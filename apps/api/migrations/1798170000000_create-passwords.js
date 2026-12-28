export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createTable('passwords', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users', onDelete: 'CASCADE' },
    password_hash: { type: 'text', notNull: true },
    failed_attempts: { type: 'integer', notNull: true, default: 0 },
    locked_until: { type: 'timestamptz' },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  // A password chosen at sign-up waits here until the code proves the contact is theirs.
  pgm.addColumn('verification_codes', { password_hash: { type: 'text' } });
  // Browser sessions are devices too.
  pgm.dropConstraint('devices', 'devices_platform_valid');
  pgm.addConstraint('devices', 'devices_platform_valid', {
    check: "platform IN ('ios', 'android', 'web')",
  });
};

export const down = (pgm) => {
  pgm.sql("delete from devices where platform = 'web'");
  pgm.dropConstraint('devices', 'devices_platform_valid');
  pgm.addConstraint('devices', 'devices_platform_valid', {
    check: "platform IN ('ios', 'android')",
  });
  pgm.dropColumn('verification_codes', 'password_hash');
  pgm.dropTable('passwords');
};
