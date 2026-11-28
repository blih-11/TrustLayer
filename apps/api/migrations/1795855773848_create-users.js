export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createTable('users', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    phone: { type: 'text', unique: true },
    email: { type: 'text', unique: true },
    phone_verified_at: { type: 'timestamptz' },
    email_verified_at: { type: 'timestamptz' },
    status: { type: 'text', notNull: true, default: 'pending' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('users', 'users_has_contact', {
    check: 'phone IS NOT NULL OR email IS NOT NULL',
  });
  pgm.addConstraint('users', 'users_email_lowercase', {
    check: 'email IS NULL OR email = lower(email)',
  });
  pgm.addConstraint('users', 'users_status_valid', {
    check: "status IN ('pending', 'active', 'locked', 'closed')",
  });

  pgm.createTable('devices', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    label: { type: 'text' },
    platform: { type: 'text', notNull: true },
    push_token: { type: 'text' },
    trusted_at: { type: 'timestamptz' },
    last_seen_at: { type: 'timestamptz' },
    revoked_at: { type: 'timestamptz' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('devices', 'devices_platform_valid', {
    check: "platform IN ('ios', 'android')",
  });
  pgm.createIndex('devices', 'user_id');
};

export const down = (pgm) => {
  pgm.dropTable('devices');
  pgm.dropTable('users');
};
