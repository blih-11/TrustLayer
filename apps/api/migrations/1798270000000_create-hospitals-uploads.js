export const shorthands = undefined;

export const up = (pgm) => {
  const id = { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') };
  const createdAt = { type: 'timestamptz', notNull: true, default: pgm.func('now()') };

  pgm.createTable('hospitals', {
    id,
    name: { type: 'text', notNull: true },
    category: { type: 'text', notNull: true },
    city: { type: 'text', notNull: true },
    area: { type: 'text', notNull: true },
    address: { type: 'text', notNull: true },
    hours: { type: 'text', notNull: true },
    services: { type: 'text[]', notNull: true, default: '{}' },
    // Only participating hospitals are shown to patients.
    participating: { type: 'boolean', notNull: true, default: false },
    created_at: createdAt,
  });
  pgm.createTable('hospital_branches', {
    id,
    hospital_id: { type: 'uuid', notNull: true, references: 'hospitals', onDelete: 'CASCADE' },
    name: { type: 'text', notNull: true },
    address: { type: 'text', notNull: true },
  });
  pgm.createIndex('hospital_branches', 'hospital_id');

  // Patients asking us to add a hospital.
  pgm.createTable('hospital_requests', {
    id,
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    name: { type: 'text', notNull: true },
    city: { type: 'text', notNull: true },
    created_at: createdAt,
  });
  pgm.createIndex('hospital_requests', ['user_id', 'created_at']);

  pgm.createTable('uploads', {
    id,
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    name: { type: 'text', notNull: true },
    content_type: { type: 'text', notNull: true },
    size_bytes: { type: 'integer', notNull: true },
    status: { type: 'text', notNull: true, default: 'pending' },
    created_at: createdAt,
  });
  pgm.addConstraint('uploads', 'uploads_status_valid', {
    check: "status in ('pending', 'stored', 'deleted')",
  });
  pgm.createIndex('uploads', ['user_id', 'created_at']);
};

export const down = (pgm) => {
  for (const table of ['uploads', 'hospital_requests', 'hospital_branches', 'hospitals']) {
    pgm.dropTable(table);
  }
};
