import { pool } from '../../db.js';
import { split, type makeOffer } from './offer.js';

export type Status =
  | 'awaiting_patient_consent'
  | 'under_review'
  | 'more_information'
  | 'approved'
  | 'declined'
  | 'awaiting_agreement'
  | 'awaiting_deposit'
  | 'ready_for_settlement'
  | 'settlement_processing'
  | 'settled'
  | 'cancelled';

export type Row = {
  id: string;
  reference: string;
  user_id: string;
  hospital_id: string;
  hospital_name: string;
  branch_id: string;
  branch_name: string;
  created_by_name: string;
  treatment_category: string;
  total_bill: number;
  bill_reference: string | null;
  hospital_note: string | null;
  patient_label: string;
  masked_phone: string;
  status: Status;
  review_stage: 'staff' | 'lender' | null;
  patient_note: string | null;
  consent_given: boolean;
  profile_linked: boolean;
  offer: ReturnType<typeof makeOffer> | null;
  agreement_accepted_at: Date | null;
  settled_at: Date | null;
  deposit: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
};

/** Statuses a patient or hospital can still cancel from. No money has moved in any of them. */
export const CANCELLABLE: Status[] = [
  'awaiting_patient_consent',
  'under_review',
  'more_information',
  'approved',
  'awaiting_agreement',
  'awaiting_deposit',
];

/** filter is SQL written in this codebase; values from requests go only in params. */
export async function find(filter: string, params: unknown[]): Promise<Row[]> {
  const { rows } = await pool.query<Row>(
    `select a.*, h.name as hospital_name, b.name as branch_name, s.name as created_by_name,
       (select json_build_object(
                 'id', p.id, 'reference', p.reference, 'applicationId', p.application_id,
                 'kind', p.kind, 'amount', p.amount, 'method', p.method, 'status', p.status,
                 'createdAt', p.created_at, 'confirmedAt', p.confirmed_at)
        from payments p where p.application_id = a.id and p.status = 'confirmed'
        order by p.confirmed_at limit 1) as deposit
     from health_applications a
     join hospitals h on h.id = a.hospital_id
     join hospital_branches b on b.id = a.branch_id
     join hospital_staff s on s.id = a.created_by
     where ${filter} order by a.updated_at desc limit 200`,
    params,
  );
  return rows;
}

/**
 * Changes an application only if it is still in one of the expected states, in one statement, so two
 * people acting at once cannot both succeed. Column names come from this codebase only.
 */
export async function move(
  id: string,
  from: Status[],
  values: Record<string, unknown>,
  extra = '',
): Promise<boolean> {
  const names = Object.keys(values);
  const sets = names.map((name, i) => `${name} = $${i + 3}`).join(', ');
  const result = await pool.query(
    `update health_applications set ${sets}, updated_at = now()
     where id = $1 and status = any($2) ${extra}`,
    [id, from, ...Object.values(values)],
  );
  return (result.rowCount ?? 0) > 0;
}

export const decide = (
  applicationId: string,
  stage: 'staff' | 'lender',
  decision: string,
  by: string,
  note: string | null,
) =>
  pool.query(
    `insert into health_decisions (application_id, stage, decision, decided_by, note)
     values ($1, $2, $3, $4, $5)`,
    [applicationId, stage, decision, by, note],
  );

const DUE_SOON_MS = 3 * 86_400_000;

/**
 * Repayments as agreed in the signed offer, shown once the hospital has been paid. Instalments are
 * not collected yet, so none is ever marked paid.
 */
function repaymentPlan(a: Row) {
  if (a.status !== 'settled' || !a.offer) return null;
  const now = Date.now();
  const instalments = a.offer.schedule.map((i) => {
    const due = Date.parse(i.dueDate);
    const status = due < now ? 'overdue' : due - now <= DUE_SOON_MS ? 'due' : 'upcoming';
    return { ...i, status };
  });
  return {
    outstanding: a.offer.totalRepay,
    paid: 0,
    total: a.offer.totalRepay,
    instalments,
    earlyRepaymentAllowed: false,
  };
}

export function patientView(a: Row) {
  return {
    id: a.id,
    reference: a.reference,
    hospital: { id: a.hospital_id, name: a.hospital_name, branch: a.branch_name },
    treatmentCategory: a.treatment_category,
    totalBill: a.total_bill,
    ...split(a.total_bill),
    status: a.status,
    statusNote: a.patient_note,
    createdAt: a.created_at.toISOString(),
    updatedAt: a.updated_at.toISOString(),
    startedBy: 'hospital',
    consentGiven: a.consent_given,
    bankConnected: a.profile_linked,
    profileLinked: a.profile_linked,
    offer: a.offer,
    agreementAcceptedAt: a.agreement_accepted_at?.toISOString() ?? null,
    deposit: a.deposit,
    settledAt: a.settled_at?.toISOString() ?? null,
    plan: repaymentPlan(a),
  };
}

const STEPS = [
  ['submitted', 'Request sent'],
  ['consent', 'Patient permission'],
  ['assessment', 'Assessment'],
  ['approved', 'Approved'],
  ['deposit', 'Patient contribution'],
  ['settlement', 'Payment to hospital'],
] as const;

const CURRENT: Record<Status, number> = {
  awaiting_patient_consent: 1,
  under_review: 2,
  more_information: 2,
  declined: 2,
  cancelled: 1,
  approved: 3,
  awaiting_agreement: 3,
  awaiting_deposit: 4,
  ready_for_settlement: 5,
  settlement_processing: 5,
  settled: 6,
};

const HOSPITAL_NOTE: Partial<Record<Status, string>> = {
  awaiting_patient_consent: 'Waiting for the patient to give permission.',
  under_review: 'The request is being reviewed.',
  more_information: 'Waiting for more information from the patient.',
  declined: 'This request was not approved.',
  ready_for_settlement: 'Eligible. Waiting for the lending partner\u2019s payment.',
  cancelled: 'This request was cancelled.',
  settlement_processing: 'Payment to your settlement account is on its way.',
  settled: 'The full bill has been paid to your settlement account.',
};

const ELIGIBILITY: Partial<Record<Status, 'eligible' | 'awaiting_patient' | 'not_eligible'>> = {
  approved: 'awaiting_patient',
  awaiting_agreement: 'awaiting_patient',
  ready_for_settlement: 'eligible',
  settlement_processing: 'eligible',
  settled: 'eligible',
  declined: 'not_eligible',
  cancelled: 'not_eligible',
};

/** What the hospital may see: progress, never finances or reasons. */
export function hospitalView(a: Row) {
  const current = CURRENT[a.status];
  const stopped = a.status === 'declined' || a.status === 'cancelled';
  return {
    id: a.id,
    reference: a.reference,
    patient: { label: a.patient_label, maskedPhone: a.masked_phone },
    treatmentCategory: a.treatment_category,
    totalCost: a.total_bill,
    // Whether treatment can go ahead. "eligible" means the lender approved and the patient signed.
    eligibility: ELIGIBILITY[a.status] ?? 'pending',
    branchId: a.branch_id,
    billReference: a.bill_reference,
    note: a.hospital_note,
    documents: [],
    status: a.status,
    statusNote: HOSPITAL_NOTE[a.status] ?? null,
    createdBy: a.created_by_name,
    createdAt: a.created_at.toISOString(),
    updatedAt: a.updated_at.toISOString(),
    steps: STEPS.map(([key, label], i) => ({
      key,
      label,
      state:
        i < current ? 'done' : i > current ? 'waiting' : stopped ? 'stopped' : ('current' as const),
    })),
  };
}
