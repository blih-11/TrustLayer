export const shorthands = undefined;

export const up = (pgm) => {
  pgm.addColumn('health_applications', { settled_at: { type: 'timestamptz' } });

  // The lender's share, as reported by the lender and then checked by operations. Money moves
  // between banks outside TrustLayer: this is the record of it.
  pgm.createTable('lender_payments', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    application_id: { type: 'uuid', notNull: true, references: 'health_applications' },
    amount: { type: 'integer', notNull: true },
    bank_reference: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true, default: 'recorded' },
    recorded_by: { type: 'text', notNull: true },
    recorded_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    checked_by: { type: 'text' },
    checked_at: { type: 'timestamptz' },
  });
  pgm.addConstraint('lender_payments', 'lender_payments_status_valid', {
    check: "status in ('recorded', 'confirmed', 'rejected')",
  });
  // One live record per request, and one bank transfer cannot pay for two requests.
  pgm.createIndex('lender_payments', 'application_id', {
    name: 'lender_payments_one_live',
    unique: true,
    where: "status <> 'rejected'",
  });
  pgm.createIndex('lender_payments', 'lower(bank_reference)', {
    name: 'lender_payments_reference_once',
    unique: true,
    where: "status <> 'rejected'",
  });
};

export const down = (pgm) => {
  pgm.dropTable('lender_payments');
  pgm.dropColumn('health_applications', 'settled_at');
};
