export const shorthands = undefined;

export const up = (pgm) => {
  // Who the person is (names, date of birth, a contact email when they signed up by phone).
  pgm.createTable('profiles', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users', onDelete: 'CASCADE' },
    first_name: { type: 'text', notNull: true },
    last_name: { type: 'text', notNull: true },
    date_of_birth: { type: 'date' },
    email: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('profiles', 'profiles_names_not_blank', {
    check: "btrim(first_name) <> '' and btrim(last_name) <> ''",
  });
  pgm.addConstraint('profiles', 'profiles_email_lowercase', {
    check: 'email is null or email = lower(email)',
  });

  // Which product spaces (Credit, Healthcare) the person has finished onboarding for.
  pgm.createTable('enrollments', {
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    space: { type: 'text', notNull: true },
    enrolled_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('enrollments', 'enrollments_pkey', { primaryKey: ['user_id', 'space'] });
  pgm.addConstraint('enrollments', 'enrollments_space_valid', {
    check: "space in ('credit', 'health')",
  });

  // The current consent state, one row per person and data source.
  pgm.createTable('consents', {
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    purpose: { type: 'text', notNull: true },
    granted: { type: 'boolean', notNull: true },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    expires_at: { type: 'timestamptz' },
  });
  pgm.addConstraint('consents', 'consents_pkey', { primaryKey: ['user_id', 'purpose'] });
  pgm.addConstraint('consents', 'consents_purpose_valid', {
    check: "purpose in ('identity','bank_transactions','mobile_money','credit_bureau','documents')",
  });

  // The permanent record of every consent change. It can be added to, never edited or deleted,
  // and it has no foreign key on purpose: the record must outlive the account. How long it is
  // kept, and how it is anonymised on erasure, needs a decision from legal and compliance.
  pgm.createTable('consent_events', {
    id: { type: 'bigserial', primaryKey: true },
    user_id: { type: 'uuid', notNull: true },
    purpose: { type: 'text', notNull: true },
    granted: { type: 'boolean', notNull: true },
    session_id: { type: 'uuid' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('consent_events', 'consent_events_purpose_valid', {
    check: "purpose in ('identity','bank_transactions','mobile_money','credit_bureau','documents')",
  });
  pgm.createIndex('consent_events', ['user_id', 'id']);
  pgm.sql(`
    create function consent_events_append_only() returns trigger language plpgsql as $fn$
    begin
      raise exception 'consent_events is append-only: % is not allowed', tg_op using errcode = '23000';
    end $fn$;
    create trigger consent_events_no_change before update or delete on consent_events
      for each row execute function consent_events_append_only();
  `);
};

export const down = (pgm) => {
  pgm.dropTable('consent_events');
  pgm.sql('drop function if exists consent_events_append_only();');
  pgm.dropTable('consents');
  pgm.dropTable('enrollments');
  pgm.dropTable('profiles');
};
