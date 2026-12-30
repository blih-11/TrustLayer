export const shorthands = undefined;

export const up = (pgm) => {
  // The hospital's Paystack subaccount. Deposits settle there, not to TrustLayer.
  pgm.addColumn('hospitals', { paystack_subaccount: { type: 'text' } });

  pgm.createTable('payments', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    application_id: { type: 'uuid', notNull: true, references: 'health_applications' },
    reference: { type: 'text', notNull: true, unique: true },
    kind: { type: 'text', notNull: true },
    amount: { type: 'integer', notNull: true },
    method: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true, default: 'pending' },
    checkout_url: { type: 'text' },
    // Money arrived that the application was not waiting for: someone must refund or reassign it.
    needs_attention: { type: 'boolean', notNull: true, default: false },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    confirmed_at: { type: 'timestamptz' },
  });
  pgm.addConstraint('payments', 'payments_status_valid', {
    check: "status in ('pending', 'confirmed', 'failed')",
  });
  pgm.addConstraint('payments', 'payments_amount_positive', { check: 'amount > 0' });
  pgm.createIndex('payments', 'application_id');
};

export const down = (pgm) => {
  pgm.dropTable('payments');
  pgm.dropColumn('hospitals', 'paystack_subaccount');
};
