export const shorthands = undefined;

// A setup token proves the holder just verified a code. It must work only once, so every
// token carries an id (jti) and the id is stored here when it is used.
export const up = (pgm) => {
  pgm.createTable('used_setup_tokens', {
    jti: { type: 'text', primaryKey: true },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'CASCADE' },
    used_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('used_setup_tokens', 'used_at');
};

export const down = (pgm) => {
  pgm.dropTable('used_setup_tokens');
};
