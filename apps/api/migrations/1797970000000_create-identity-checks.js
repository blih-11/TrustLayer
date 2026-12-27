export const shorthands = undefined;

export const up = (pgm) => {
  // NIN and BVN verification, one row per person. Raw numbers are never stored: only a keyed
  // hash, to stop one identity being verified on two accounts.
  pgm.createTable('identity_checks', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users', onDelete: 'CASCADE' },
    nin_status: { type: 'text', notNull: true, default: 'not_started' },
    nin_hash: { type: 'text' },
    // From the NIN record, kept to compare with the BVN record.
    first_name: { type: 'text' },
    last_name: { type: 'text' },
    date_of_birth: { type: 'date' },
    bvn_status: { type: 'text', notNull: true, default: 'not_started' },
    bvn_hash: { type: 'text' },
    bvn_name_matches: { type: 'boolean' },
    code_hash: { type: 'text' },
    code_sent_at: { type: 'timestamptz' },
    code_attempts: { type: 'integer', notNull: true, default: 0 },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  for (const column of ['nin_status', 'bvn_status']) {
    pgm.addConstraint('identity_checks', `identity_checks_${column}_valid`, {
      check: `${column} in ('not_started','pending','verified','in_review','failed')`,
    });
  }
  // Unique only once ownership is shown (BVN code), so typing someone else's NIN cannot block them.
  for (const column of ['nin_hash', 'bvn_hash']) {
    pgm.createIndex('identity_checks', column, {
      name: `identity_checks_${column}_verified`,
      unique: true,
      where: "bvn_status = 'verified'",
    });
  }

  // Every lookup costs money and reveals personal details, so each account has a budget.
  pgm.createTable('identity_lookups', {
    id: { type: 'bigserial', primaryKey: true },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    kind: { type: 'text', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('identity_lookups', ['user_id', 'kind', 'created_at']);
};

export const down = (pgm) => {
  pgm.dropTable('identity_lookups');
  pgm.dropTable('identity_checks');
};
