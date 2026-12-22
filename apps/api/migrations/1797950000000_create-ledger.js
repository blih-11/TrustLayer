export const shorthands = undefined;

// The money ledger: double-entry, append-only, balanced by the database itself.
// The rules live here (not only in code) so that no bug, script or manual query can create an
// unbalanced journal or change history. Corrections are new journals that reverse old ones.
export const up = (pgm) => {
  pgm.sql(`
    create schema ledger;

    -- ------------------------------------------------------------ accounts
    create table ledger.accounts (
      id           uuid primary key default gen_random_uuid(),
      code         text not null,
      name         text,
      type         text not null check (type in ('asset','liability','revenue','expense','equity')),
      normal_side  char(1) not null check (normal_side in ('D','C')),
      currency     char(3) not null default 'NGN',
      owner_type   text,
      owner_id     uuid,
      closed_at    timestamptz,
      created_at   timestamptz not null default now(),
      unique (id, currency),
      check ((owner_type is null) = (owner_id is null))
    );
    -- One account per code, currency and owner. Null owners count as equal (system accounts).
    create unique index accounts_identity_key on ledger.accounts
      (code, currency, coalesce(owner_type, ''), coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid));

    -- ------------------------------------------------------------ journals
    create table ledger.journals (
      id               uuid primary key default gen_random_uuid(),
      idempotency_key  text not null unique,
      payload_hash     text not null,
      event_type       text not null,
      description      text,
      reference_type   text,
      reference_id     text,
      provider_ref     text,
      reverses_id      uuid unique references ledger.journals(id),
      effective_at     timestamptz not null default now(),
      created_by       uuid,
      created_at       timestamptz not null default now(),
      check (reverses_id is distinct from id)
    );
    create index journals_reference_idx on ledger.journals (reference_type, reference_id);
    create index journals_provider_ref_idx on ledger.journals (provider_ref) where provider_ref is not null;

    -- ------------------------------------------------------------ entries
    create table ledger.entries (
      id          bigserial primary key,
      journal_id  uuid not null references ledger.journals(id),
      account_id  uuid not null,
      direction   char(1) not null check (direction in ('D','C')),
      amount      bigint not null check (amount > 0),
      currency    char(3) not null,
      created_at  timestamptz not null default now(),
      -- An entry must use the same currency as its account.
      foreign key (account_id, currency) references ledger.accounts (id, currency)
    );
    create index entries_account_idx on ledger.entries (account_id, id);
    create index entries_journal_idx on ledger.entries (journal_id);

    -- --------------------------------------------- history can never be edited
    create function ledger.forbid_change() returns trigger language plpgsql as $fn$
    begin
      raise exception 'ledger.% is append-only: % is not allowed', tg_table_name, tg_op
        using errcode = '23000';
    end $fn$;

    create trigger journals_append_only before update or delete on ledger.journals
      for each row execute function ledger.forbid_change();
    create trigger entries_append_only before update or delete on ledger.entries
      for each row execute function ledger.forbid_change();

    -- Accounts: identity is fixed, they can be closed once, and they are never deleted.
    create function ledger.guard_accounts() returns trigger language plpgsql as $fn$
    begin
      if tg_op = 'DELETE' then
        raise exception 'ledger.accounts rows cannot be deleted' using errcode = '23000';
      end if;
      if new.code is distinct from old.code
         or new.type is distinct from old.type
         or new.normal_side is distinct from old.normal_side
         or new.currency is distinct from old.currency
         or new.owner_type is distinct from old.owner_type
         or new.owner_id is distinct from old.owner_id
         or new.created_at is distinct from old.created_at then
        raise exception 'ledger.accounts identity cannot be changed' using errcode = '23000';
      end if;
      if old.closed_at is not null and new.closed_at is distinct from old.closed_at then
        raise exception 'a closed ledger account cannot be reopened' using errcode = '23000';
      end if;
      return new;
    end $fn$;
    create trigger accounts_guard before update or delete on ledger.accounts
      for each row execute function ledger.guard_accounts();

    -- Nothing can be posted to a closed account.
    create function ledger.guard_entry_account() returns trigger language plpgsql as $fn$
    begin
      if exists (select 1 from ledger.accounts where id = new.account_id and closed_at is not null) then
        raise exception 'ledger account % is closed', new.account_id using errcode = '23514';
      end if;
      return new;
    end $fn$;
    create trigger entries_account_open before insert on ledger.entries
      for each row execute function ledger.guard_entry_account();

    -- ------------------------------------- every journal must balance, at commit
    create function ledger.check_journal(p_journal uuid) returns void language plpgsql as $fn$
    declare
      v_count     int;
      v_curr      int;
      v_unbal     int;
      v_reverses  uuid;
      v_orig_rev  uuid;
      v_mismatch  int;
    begin
      select count(*), count(distinct currency) into v_count, v_curr
        from ledger.entries where journal_id = p_journal;
      if v_count < 2 then
        raise exception 'ledger journal % needs at least 2 entries (has %)', p_journal, v_count
          using errcode = '23514';
      end if;
      if v_curr > 1 then
        raise exception 'ledger journal % mixes currencies', p_journal using errcode = '23514';
      end if;

      select count(*) into v_unbal from (
        select sum(case direction when 'D' then amount else -amount end) as net
          from ledger.entries where journal_id = p_journal
      ) s where net <> 0;
      if v_unbal > 0 then
        raise exception 'ledger journal % is not balanced (debits must equal credits)', p_journal
          using errcode = '23514';
      end if;

      select reverses_id into v_reverses from ledger.journals where id = p_journal;
      if v_reverses is not null then
        select reverses_id into v_orig_rev from ledger.journals where id = v_reverses;
        if v_orig_rev is not null then
          raise exception 'ledger journal % cannot reverse a reversal', p_journal using errcode = '23514';
        end if;
        -- Together, the original and its reversal must net to zero on every account.
        select count(*) into v_mismatch from (
          select account_id,
                 sum(case direction when 'D' then amount else -amount end) as net
            from ledger.entries where journal_id in (p_journal, v_reverses)
            group by account_id
        ) s where net <> 0;
        if v_mismatch > 0 then
          raise exception 'ledger reversal % does not mirror journal %', p_journal, v_reverses
            using errcode = '23514';
        end if;
      end if;
    end $fn$;

    create function ledger.trg_check_entry() returns trigger language plpgsql as $fn$
    begin
      perform ledger.check_journal(new.journal_id);
      return null;
    end $fn$;
    create function ledger.trg_check_journal() returns trigger language plpgsql as $fn$
    begin
      perform ledger.check_journal(new.id);
      return null;
    end $fn$;

    create constraint trigger entries_balanced after insert on ledger.entries
      deferrable initially deferred for each row execute function ledger.trg_check_entry();
    create constraint trigger journals_have_entries after insert on ledger.journals
      deferrable initially deferred for each row execute function ledger.trg_check_journal();

    -- ------------------------------------------------------------ read models
    create view ledger.account_balances as
      select account_id, code, type, normal_side, currency, owner_type, owner_id, closed_at,
             debits, credits,
             case normal_side when 'D' then debits - credits else credits - debits end as balance
      from (
        select a.id as account_id, a.code, a.type, a.normal_side, a.currency,
               a.owner_type, a.owner_id, a.closed_at,
               coalesce(sum(e.amount) filter (where e.direction = 'D'), 0)::bigint as debits,
               coalesce(sum(e.amount) filter (where e.direction = 'C'), 0)::bigint as credits
        from ledger.accounts a
        left join ledger.entries e on e.account_id = a.id
        group by a.id
      ) t;

    -- Total debits must always equal total credits. A difference means the ledger is corrupt.
    create view ledger.trial_balance as
      select currency,
             coalesce(sum(amount) filter (where direction = 'D'), 0)::bigint as total_debits,
             coalesce(sum(amount) filter (where direction = 'C'), 0)::bigint as total_credits
      from ledger.entries
      group by currency;
  `);
};

export const down = (pgm) => {
  pgm.sql('drop schema ledger cascade;');
};
