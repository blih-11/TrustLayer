export const shorthands = undefined;

export const up = (pgm) => {
  const now = { type: 'timestamptz', notNull: true, default: pgm.func('now()') };
  pgm.createSequence('health_application_reference');

  // One financing request, shared by the patient and the hospital.
  pgm.createTable('health_applications', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    reference: { type: 'text', notNull: true, unique: true },
    user_id: { type: 'uuid', notNull: true, references: 'users' },
    hospital_id: { type: 'uuid', notNull: true, references: 'hospitals' },
    branch_id: { type: 'uuid', notNull: true, references: 'hospital_branches' },
    created_by: { type: 'uuid', notNull: true, references: 'hospital_staff' },
    treatment_category: { type: 'text', notNull: true },
    total_bill: { type: 'integer', notNull: true },
    bill_reference: { type: 'text' },
    hospital_note: { type: 'text' },
    patient_label: { type: 'text', notNull: true },
    masked_phone: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true, default: 'awaiting_patient_consent' },
    // While under review: who has to act next.
    review_stage: { type: 'text' },
    patient_note: { type: 'text' },
    consent_given: { type: 'boolean', notNull: true, default: false },
    profile_linked: { type: 'boolean', notNull: true, default: false },
    offer: { type: 'jsonb' },
    agreement_accepted_at: { type: 'timestamptz' },
    created_at: now,
    updated_at: now,
  });
  pgm.addConstraint('health_applications', 'health_applications_total_positive', {
    check: 'total_bill > 0',
  });
  pgm.createIndex('health_applications', 'user_id');
  pgm.createIndex('health_applications', ['hospital_id', 'branch_id']);

  // Who decided what, and why. Append-only, and never shown to hospitals.
  pgm.createTable('health_decisions', {
    id: { type: 'bigserial', primaryKey: true },
    application_id: { type: 'uuid', notNull: true, references: 'health_applications' },
    stage: { type: 'text', notNull: true },
    decision: { type: 'text', notNull: true },
    decided_by: { type: 'text', notNull: true },
    note: { type: 'text' },
    at: now,
  });
};

export const down = (pgm) => {
  pgm.dropTable('health_decisions');
  pgm.dropTable('health_applications');
  pgm.dropSequence('health_application_reference');
};
