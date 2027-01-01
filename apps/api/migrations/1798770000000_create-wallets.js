export const shorthands = undefined;

export const up = (pgm) => {
  const now = { type: 'timestamptz', notNull: true, default: pgm.func('now()') };

  // One virtual account per patient, provided by the lending bank.
  pgm.createTable('wallets', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users' },
    account_number: { type: 'text', notNull: true, unique: true },
    bank_name: { type: 'text', notNull: true },
    created_at: now,
  });

  // Every movement, never edited. The balance is their sum.
  pgm.createTable('wallet_entries', {
    id: { type: 'bigserial', primaryKey: true },
    user_id: { type: 'uuid', notNull: true, references: 'wallets' },
    // Positive is money in, negative is money out.
    amount: { type: 'integer', notNull: true },
    kind: { type: 'text', notNull: true },
    reference: { type: 'text', notNull: true, unique: true },
    application_id: { type: 'uuid', references: 'health_applications' },
    created_at: now,
  });
  pgm.addConstraint('wallet_entries', 'wallet_entries_kind_valid', {
    check:
      "kind in ('customer_credit','lender_credit','unmatched_credit','settlement','withdrawal','reversal')",
  });
  pgm.createIndex('wallet_entries', 'user_id');

  pgm.addColumns('hospitals', {
    settlement_bank_code: { type: 'text' },
    settlement_account: { type: 'text' },
  });
  // The transfer to the hospital now in progress.
  pgm.addColumn('health_applications', { settlement_reference: { type: 'text' } });
};

export const down = (pgm) => {
  pgm.dropColumn('health_applications', 'settlement_reference');
  pgm.dropColumns('hospitals', ['settlement_bank_code', 'settlement_account']);
  pgm.dropTable('wallet_entries');
  pgm.dropTable('wallets');
};
