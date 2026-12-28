export const shorthands = undefined;

export const up = (pgm) => {
  const id = { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') };
  const now = { type: 'timestamptz', notNull: true, default: pgm.func('now()') };
  const hospital = { type: 'uuid', notNull: true, references: 'hospitals', onDelete: 'CASCADE' };
  const staff = { type: 'uuid', notNull: true, references: 'hospital_staff', onDelete: 'CASCADE' };

  // Hospital staff are separate from patients: their own accounts, passwords and sessions.
  pgm.createTable('hospital_staff', {
    id,
    hospital_id: hospital,
    name: { type: 'text', notNull: true },
    email: { type: 'text', notNull: true, unique: true },
    role: { type: 'text', notNull: true },
    branch_id: { type: 'uuid', references: 'hospital_branches' },
    status: { type: 'text', notNull: true, default: 'invited' },
    password_hash: { type: 'text' },
    failed_attempts: { type: 'integer', notNull: true, default: 0 },
    locked_until: { type: 'timestamptz' },
    invite_hash: { type: 'text', unique: true },
    invite_expires_at: { type: 'timestamptz' },
    invite_sent_at: { type: 'timestamptz' },
    created_at: now,
  });
  pgm.addConstraint('hospital_staff', 'hospital_staff_role_valid', {
    check: "role in ('administrator','finance_officer','front_desk','medical_staff')",
  });
  pgm.addConstraint('hospital_staff', 'hospital_staff_status_valid', {
    check: "status in ('active','invited','disabled')",
  });
  pgm.addConstraint('hospital_staff', 'hospital_staff_email_lowercase', {
    check: 'email = lower(email)',
  });
  pgm.createIndex('hospital_staff', 'hospital_id');

  pgm.createTable('hospital_sessions', {
    id,
    staff_id: staff,
    refresh_token_hash: { type: 'text', notNull: true, unique: true },
    expires_at: { type: 'timestamptz', notNull: true },
    revoked_at: { type: 'timestamptz' },
    created_at: now,
  });
  pgm.createIndex('hospital_sessions', 'staff_id');

  pgm.createTable('hospital_activity', {
    id: { type: 'bigserial', primaryKey: true },
    hospital_id: hospital,
    who: { type: 'text', notNull: true },
    what: { type: 'text', notNull: true },
    at: now,
  });
  pgm.createIndex('hospital_activity', ['hospital_id', 'id']);
};

export const down = (pgm) => {
  for (const table of ['hospital_activity', 'hospital_sessions', 'hospital_staff']) {
    pgm.dropTable(table);
  }
};
