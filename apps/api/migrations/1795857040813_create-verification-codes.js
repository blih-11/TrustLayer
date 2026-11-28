export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createTable('verification_codes', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    channel: { type: 'text', notNull: true },
    purpose: { type: 'text', notNull: true },
    code_hash: { type: 'text', notNull: true },
    attempts: { type: 'integer', notNull: true, default: 0 },
    expires_at: { type: 'timestamptz', notNull: true },
    consumed_at: { type: 'timestamptz' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('verification_codes', 'verification_codes_channel_valid', {
    check: "channel IN ('phone', 'email')",
  });
  pgm.addConstraint('verification_codes', 'verification_codes_purpose_valid', {
    check: "purpose IN ('register', 'login', 'reset')",
  });
  pgm.createIndex('verification_codes', ['user_id', 'purpose']);
};

export const down = (pgm) => {
  pgm.dropTable('verification_codes');
};
