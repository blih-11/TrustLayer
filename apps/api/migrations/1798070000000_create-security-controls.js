export const shorthands = undefined;

export const up = (pgm) => {
  // When this session last confirmed the PIN, for sensitive actions.
  pgm.addColumn('sessions', { stepped_up_at: { type: 'timestamptz' } });

  // Codes sent per destination, to cap SMS and email costs. Only a keyed hash is stored.
  pgm.createTable('code_sends', {
    id: { type: 'bigserial', primaryKey: true },
    destination_hash: { type: 'text', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('code_sends', ['destination_hash', 'created_at']);
};

export const down = (pgm) => {
  pgm.dropTable('code_sends');
  pgm.dropColumn('sessions', 'stepped_up_at');
};
