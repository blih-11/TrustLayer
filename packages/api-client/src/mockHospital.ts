/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  ApplicationStatus,
  AskAnswer,
  Dispute,
  HospitalAgreement,
  HospitalArea,
  HospitalNotice,
  HospitalOrg,
  HospitalRequest,
  HospitalStaff,
  HospitalTransaction,
  Settlement,
} from '@trustlayer/types';
import { canOpen } from '@trustlayer/types';
import type { MockStorage } from './mock';

/** Demo sign-ins for the hospital portal. Every account uses the same password. */
export const mockHospitalAccounts = {
  password: 'TrustLayer1',
  administrator: 'admin@samplehospital.example',
  finance_officer: 'finance@samplehospital.example',
  front_desk: 'staff@samplehospital.example',
  medical_staff: 'clinician@samplehospital.example',
};

const D = 86_400_000;
const at = (offset: number) => new Date(Date.now() + offset).toISOString();
const now = () => new Date().toISOString();
let seq = 100;
const id = (p: string) => `${p}_${++seq}`;

type State = {
  org: HospitalOrg;
  staff: HospitalStaff[];
  requests: HospitalRequest[];
  settlements: Settlement[];
  disputes: Dispute[];
  notices: HospitalNotice[];
  activity: Array<{ id: string; who: string; what: string; at: string }>;
  adjustments: Array<{
    reference: string;
    type: 'refund' | 'adjustment';
    amount: number;
    date: string;
  }>;
  changeRequests: string[];
  nextRef: number;
};

const stepOrder = [
  'submitted',
  'consent',
  'assessment',
  'approved',
  'deposit',
  'settlement',
] as const;
const stepLabel = {
  submitted: 'Submitted',
  consent: 'Patient consent',
  assessment: 'Assessment',
  approved: 'Approved',
  deposit: 'Patient deposit',
  settlement: 'Settlement',
};
const currentStep: Record<ApplicationStatus, number> = {
  draft: 0,
  submitted: 1,
  awaiting_patient_consent: 1,
  awaiting_assessment: 2,
  under_review: 2,
  more_information: 2,
  approved: 3,
  awaiting_agreement: 4,
  awaiting_deposit: 4,
  ready_for_settlement: 5,
  settlement_processing: 5,
  settled: 6,
  declined: 2,
  cancelled: -1,
  disputed: 5,
};
function steps(status: ApplicationStatus): HospitalRequest['steps'] {
  const cur = currentStep[status];
  const stopped = status === 'declined' || status === 'cancelled';
  return stepOrder.map((key, i) => ({
    key,
    label: stepLabel[key],
    state:
      status === 'cancelled'
        ? i === 0
          ? 'done'
          : 'waiting'
        : i < cur
          ? 'done'
          : i === cur
            ? stopped
              ? 'stopped'
              : 'current'
            : 'waiting',
  }));
}

const notes: Partial<Record<ApplicationStatus, string>> = {
  draft: 'Not sent yet. Submit it to send the patient a secure link.',
  awaiting_patient_consent: 'Waiting for the patient to give consent. You can resend the link.',
  awaiting_assessment: 'TrustLayer is assessing the request. This usually takes a few minutes.',
  under_review: 'A TrustLayer reviewer is checking this request.',
  more_information: 'Upload an updated invoice that shows the itemised treatment cost.',
  approved: 'Approved. Waiting for the patient to accept the offer.',
  awaiting_agreement: 'Approved. Waiting for the patient to sign the financing agreement.',
  awaiting_deposit:
    'Waiting for the patient to pay the initial contribution. You can resend the payment link.',
  ready_for_settlement: 'Contribution confirmed. TrustLayer will pay your settlement account.',
  settlement_processing: 'TrustLayer is paying your settlement account.',
  settled: 'Settled to your account.',
  declined:
    'Not approved. The patient has been told. Assessment reasons are not shared with hospitals.',
  cancelled: 'This request was cancelled.',
  disputed: 'You raised a settlement dispute. Operations is reviewing it.',
};

function req(
  n: number,
  patient: string,
  category: string,
  cost: number,
  status: ApplicationStatus,
  updated: number,
  branchId = 'br_main',
  createdBy = 'Sample Staff',
): HospitalRequest {
  return {
    id: `hr_${n}`,
    reference: `HF-0000-${String(n).padStart(4, '0')}`,
    patient: { label: `Patient ${patient}`, maskedPhone: `•••• ${4800 + n * 7}` },
    treatmentCategory: category,
    totalCost: cost,
    branchId,
    billReference: `INV-${2030 + n}`,
    note: null,
    documents: [status === 'more_information' ? 'Estimate.pdf' : 'Invoice.pdf'],
    status,
    statusNote: notes[status] ?? null,
    createdBy,
    createdAt: at(updated - 3 * D),
    updatedAt: at(updated),
    steps: steps(status),
  };
}

function seed(): State {
  const requests = [
    req(1, 'A', 'Surgery', 500_000, 'awaiting_deposit', -0.1 * D),
    req(2, 'B', 'Maternity', 400_000, 'settlement_processing', -1 * D),
    req(3, 'C', 'Imaging', 120_000, 'settled', -22 * D),
    req(4, 'D', 'Dental', 85_000, 'declined', -24 * D, 'br_second'),
    req(5, 'E', 'Cardiology', 650_000, 'awaiting_patient_consent', -1 * D),
    req(6, 'F', 'Physiotherapy', 70_000, 'cancelled', -25 * D),
    req(7, 'G', 'Surgery', 900_000, 'ready_for_settlement', -26 * D),
    req(8, 'H', 'Maternity', 240_000, 'settled', -27 * D, 'br_second'),
    req(9, 'I', 'ENT', 310_000, 'more_information', -2 * D),
    req(10, 'J', 'Orthopaedics', 450_000, 'ready_for_settlement', -3 * D),
  ];
  const s = (
    r: number,
    status: Settlement['status'],
    tx: number,
    settled: number | null,
    failure: string | null = null,
  ): Settlement => {
    const x = requests[r - 1]!;
    return {
      id: `st_${r}`,
      requestId: x.id,
      reference: x.reference,
      approvedAmount: Math.round(x.totalCost * 0.8),
      contribution: 'confirmed',
      status,
      transactionRef: `TX-${String(tx).padStart(4, '0')}`,
      settledAt: settled === null ? null : at(settled),
      receipt: status === 'settled',
      failureReason: failure,
    };
  };
  return {
    org: {
      id: 'hosp_1',
      name: 'Crystalline Medicare',
      registeredName: 'Crystalline Medicare Limited',
      category: 'Private general hospital',
      registrationNumber: 'RC 1234567 (sample)',
      address: '14 Admiralty Way, Lekki Phase 1, Lagos',
      phone: '+234 801 234 5678',
      email: 'billing@crystallinemedicare.example',
      representative: { name: 'Dr. Amaka Obi', role: 'Chief Medical Director' },
      branches: [
        { id: 'br_main', name: 'Main branch', address: '14 Admiralty Way, Lekki' },
        { id: 'br_second', name: 'Second branch', address: '3 Allen Avenue, Ikeja' },
      ],
      verifiedAt: at(-22 * D),
      documents: [
        { name: 'CAC registration certificate', status: 'verified' },
        { name: 'Healthcare facility operating licence', status: 'verified' },
        { name: 'Representative identification', status: 'verified' },
        { name: 'Settlement account letter', status: 'verified' },
      ],
    },
    staff: [
      {
        id: 'hs_1',
        name: 'Sample Admin',
        email: mockHospitalAccounts.administrator,
        role: 'administrator',
        branchId: null,
        status: 'active',
      },
      {
        id: 'hs_2',
        name: 'Sample Finance',
        email: mockHospitalAccounts.finance_officer,
        role: 'finance_officer',
        branchId: 'br_main',
        status: 'active',
      },
      {
        id: 'hs_3',
        name: 'Sample Staff',
        email: mockHospitalAccounts.front_desk,
        role: 'front_desk',
        branchId: 'br_main',
        status: 'active',
      },
      {
        id: 'hs_4',
        name: 'Sample Clinician',
        email: mockHospitalAccounts.medical_staff,
        role: 'medical_staff',
        branchId: 'br_second',
        status: 'active',
      },
      {
        id: 'hs_5',
        name: 'Pending invite',
        email: 'nurse@samplehospital.example',
        role: 'medical_staff',
        branchId: 'br_second',
        status: 'invited',
      },
    ],
    requests,
    settlements: [
      s(2, 'processing', 1, null),
      s(3, 'settled', 0, -22 * D),
      s(7, 'pending', 4, null),
      s(8, 'settled', 3, -27 * D),
      s(10, 'failed', 5, null, 'The receiving bank rejected the transfer: account name mismatch.'),
    ],
    disputes: [],
    notices: [
      {
        id: 'hn_1',
        title: 'Settlement failed',
        body: 'HF-0000-0010 could not be paid. Check your settlement account.',
        createdAt: at(-0.2 * D),
        unread: true,
        href: '/hospital/settlements',
      },
      {
        id: 'hn_2',
        title: 'Information needed',
        body: 'HF-0000-0009 needs an updated invoice.',
        createdAt: at(-2 * D),
        unread: true,
        href: '/hospital/requests/hr_9',
      },
      {
        id: 'hn_3',
        title: 'Settlement received',
        body: 'HF-0000-0003 was settled to your account.',
        createdAt: at(-22 * D),
        unread: false,
        href: '/hospital/settlements',
      },
    ],
    activity: [
      {
        id: 'a1',
        who: 'Sample Admin',
        what: 'Invited nurse@samplehospital.example as Medical staff',
        at: at(-1 * D),
      },
      { id: 'a2', who: 'Sample Staff', what: 'Created HF-0000-0005', at: at(-4 * D) },
      { id: 'a3', who: 'Sample Finance', what: 'Downloaded the settlement report', at: at(-6 * D) },
    ],
    adjustments: [
      { reference: 'HF-0000-0006', type: 'refund', amount: 35_000, date: at(-25 * D) },
      { reference: 'HF-0000-0004', type: 'adjustment', amount: 12_500, date: at(-24 * D) },
    ],
    changeRequests: [],
    nextRef: 11,
  };
}

const agreement: HospitalAgreement = {
  version: '1.2',
  status: 'active',
  acceptedAt: '2026-11-14T10:00:00.000Z',
  acceptedBy: 'Sample Administrator',
  settlementTiming: 'Within 2 business days of a confirmed patient deposit',
  serviceFee: 'Per the fee schedule in the agreement (sample)',
  nextReview: '2027-11-14T00:00:00.000Z',
  clauses: [
    ['Settlement conditions', 'When TrustLayer pays the hospital for an approved request.'],
    ['Responsibilities', 'What the hospital and TrustLayer each commit to.'],
    ['Patient billing requirements', 'Invoice and estimate details required on every request.'],
    ['Refund and cancellation handling', 'How refunds and cancelled treatments are processed.'],
    ['Dispute management', 'How settlement disputes are raised and resolved.'],
    ['Data processing obligations', 'Limits on how patient data is used and shared.'],
    ['Service fees', 'Fees that apply to settled financing requests.'],
  ].map(([title, summary]) => ({
    title: title!,
    summary: summary!,
    text: `${summary} This is sample clause text for the portal prototype. The signed agreement PDF is the binding version.`,
  })),
};

/** Moves a request forward the way the patient and TrustLayer would. */
function advance(s: State) {
  for (const r of s.requests) {
    const age = Date.now() - Date.parse(r.updatedAt);
    const move = (status: ApplicationStatus) =>
      Object.assign(r, {
        status,
        statusNote: notes[status] ?? null,
        steps: steps(status),
        updatedAt: now(),
      });
    const fresh = Number(r.id.split('_')[1]) > 10; // seeded requests stay put
    if (!fresh) continue;
    if (r.status === 'awaiting_patient_consent' && age > 8000) move('awaiting_assessment');
    else if (r.status === 'awaiting_assessment' && age > 5000)
      move(r.totalCost > 1_500_000 ? 'under_review' : 'awaiting_agreement');
    else if (r.status === 'awaiting_agreement' && age > 5000) move('awaiting_deposit');
  }
  for (const st of s.settlements) {
    if (st.status === 'processing' && st.requestId !== 'hr_2' && st.settledAt === null) {
      const r = s.requests.find((x) => x.id === st.requestId)!;
      if (Date.now() - Date.parse(r.updatedAt) > 5000) {
        Object.assign(st, { status: 'settled', settledAt: now(), receipt: true });
        Object.assign(r, {
          status: 'settled',
          statusNote: notes.settled,
          steps: steps('settled'),
          updatedAt: now(),
        });
      }
    }
  }
}

function dashboard(s: State) {
  const R = s.requests;
  const count = (...st: ApplicationStatus[]) => R.filter((r) => st.includes(r.status)).length;
  const month = Date.now() - 30 * D;
  const settled = s.settlements.filter((x) => x.status === 'settled');
  const pending = s.settlements.filter((x) => x.status !== 'settled');
  const approvedStatuses: ApplicationStatus[] = [
    'approved',
    'awaiting_agreement',
    'awaiting_deposit',
    'ready_for_settlement',
    'settlement_processing',
    'settled',
    'disputed',
  ];
  const approved = R.filter((r) => approvedStatuses.includes(r.status));
  const awaitingDeposit = R.filter((r) => r.status === 'awaiting_deposit');
  const sum = (xs: Settlement[]) => xs.reduce((a, x) => a + x.approvedAmount, 0);
  return {
    requests: {
      total: R.filter((r) => r.status !== 'draft').length,
      thisMonth: R.filter((r) => Date.parse(r.createdAt) > month).length,
      pending: count(
        'awaiting_patient_consent',
        'awaiting_assessment',
        'under_review',
        'more_information',
        'approved',
        'awaiting_agreement',
        'awaiting_deposit',
      ),
      needPatientAction: count(
        'awaiting_patient_consent',
        'awaiting_agreement',
        'awaiting_deposit',
      ),
      approved: approved.length,
      declined: count('declined'),
    },
    settlement: {
      awaitingDeposit: awaitingDeposit.length,
      oldestDepositDays: Math.max(
        0,
        ...awaitingDeposit.map((r) => Math.floor((Date.now() - Date.parse(r.updatedAt)) / D)),
      ),
      awaiting: pending.length,
      completed: settled.length,
      completedThisMonth: settled.filter((x) => Date.parse(x.settledAt!) > month).length,
      totalValue: sum(settled),
      valueThisMonth: sum(settled.filter((x) => Date.parse(x.settledAt!) > month)),
      approvedValue: approved.reduce((a, r) => a + Math.round(r.totalCost * 0.8), 0),
      contributionsValue: approved.reduce((a, r) => a + Math.round(r.totalCost * 0.2), 0),
      pendingValue: sum(pending),
    },
    reconciliation: {
      matched: settled.length,
      differences: s.settlements.filter((x) => x.status === 'failed' || x.status === 'disputed')
        .length,
    },
    recent: transactions(s).slice(0, 5),
  };
}

function transactions(s: State): HospitalTransaction[] {
  const list: HospitalTransaction[] = [];
  for (const st of s.settlements) {
    list.push({
      reference: st.reference,
      requestId: st.requestId,
      type: 'settlement',
      date: st.settledAt ?? s.requests.find((r) => r.id === st.requestId)!.updatedAt,
      amount: st.approvedAmount,
      status:
        st.status === 'settled'
          ? 'settled'
          : st.status === 'failed'
            ? 'failed'
            : st.status === 'pending'
              ? 'pending'
              : 'processing',
    });
  }
  for (const r of s.requests.filter((x) =>
    ['ready_for_settlement', 'settlement_processing', 'settled'].includes(x.status),
  )) {
    list.push({
      reference: r.reference,
      requestId: r.id,
      type: 'deposit',
      date: r.createdAt,
      amount: Math.round(r.totalCost * 0.2),
      status: 'confirmed',
    });
  }
  for (const a of s.adjustments) {
    const r = s.requests.find((x) => x.reference === a.reference)!;
    list.push({
      reference: a.reference,
      requestId: r.id,
      type: a.type,
      date: a.date,
      amount: a.amount,
      status: 'settled',
    });
  }
  return list.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

const answers: Array<[RegExp, string]> = [
  [
    /consent/i,
    'A request waits for patient consent until the patient opens the secure link and agrees. You can resend the link from the request page. Patients have 7 days before the link expires.',
  ],
  [
    /settle|arrive|paid/i,
    'TrustLayer pays your settlement account within 2 business days of a confirmed patient deposit. You can follow each payment on the Settlement page.',
  ],
  [
    /agreement/i,
    '"Awaiting financing agreement" means the patient was approved and still has to sign their agreement in the app. Nothing is needed from you.',
  ],
  [
    /fail/i,
    'A failed settlement usually means the bank rejected the transfer, often an account name mismatch. Check your settlement account letter, then report an issue from the Settlement page so operations can retry.',
  ],
  [
    /declin|why|reason|income|credit|score/i,
    'Hospitals see request status only. Assessment reasons and patient finances are never shared with hospitals.',
  ],
];

export function createHospitalMockFetch(
  opts: { latencyMs?: number; storage?: MockStorage } = {},
): typeof fetch {
  const latency = opts.latencyMs ?? 350;
  let s: State;
  const tokens = new Map<string, string>(); // token → staffId
  try {
    const d = JSON.parse(opts.storage?.load() ?? '');
    s = d.s;
    d.tokens.forEach(([k, v]: [string, string]) => tokens.set(k, v));
  } catch {
    s = seed();
  }
  const save = () => opts.storage?.save(JSON.stringify({ s, tokens: [...tokens] }));

  type Staff = HospitalStaff;
  type H = (b: any, me: Staff, p: Record<string, string>, q: URLSearchParams) => [number, unknown];
  const routes: Array<[string, RegExp, HospitalArea | null, H]> = [];
  const route = (m: string, path: string, area: HospitalArea | null, h: H) =>
    routes.push([m, new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), area, h]);
  const log = (me: Staff, what: string) =>
    s.activity.unshift({ id: id('a'), who: me.name, what, at: now() });
  const scoped = (me: Staff) =>
    s.requests.filter(
      (r) =>
        me.role === 'administrator' ||
        me.role === 'finance_officer' ||
        !me.branchId ||
        r.branchId === me.branchId,
    );
  const findReq = (me: Staff, rid: string) => scoped(me).find((r) => r.id === rid);
  /** Medical staff see treatment and billing only. */
  const view = (me: Staff, r: HospitalRequest) =>
    me.role === 'medical_staff' ? { ...r, statusNote: null, createdBy: '—' } : r;

  route('GET', '/hospital/me', null, (_b, me) => [
    200,
    { staff: me, hospital: { id: s.org.id, name: s.org.name, branches: s.org.branches } },
  ]);
  route('POST', '/hospital/auth/logout', null, () => [204, null]);
  route('GET', '/hospital/dashboard', 'dashboard', () => [200, dashboard(s)]);
  route('GET', '/hospital/requests', 'requests', (_b, me) => [
    200,
    scoped(me)
      .map((r) => view(me, r))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
  ]);
  route('GET', '/hospital/requests/:id', 'requests', (_b, me, p) => {
    const r = findReq(me, p.id!);
    return r ? [200, view(me, r)] : [404, { error: 'Request not found' }];
  });
  route('GET', '/hospital/patients/lookup', 'createRequest', (_b, _me, _p, q) => {
    const v = (q.get('q') ?? '').replace(/\D/g, '');
    if (v.length < 6 || v.endsWith('0'))
      return [200, { found: false, patientId: null, label: null, maskedPhone: null }];
    return [
      200,
      {
        found: true,
        patientId: `pt_${v.slice(-4)}`,
        label: `Patient ${String.fromCharCode(65 + (Number(v.slice(-2)) % 26))}`,
        maskedPhone: `phone ending ${v.slice(-4)}`,
      },
    ];
  });
  route('POST', '/hospital/requests', 'createRequest', (b, me) => {
    if (!b.patientId) return [400, { error: 'Find the patient first.' }];
    if (!b.draft && (!b.treatmentCategory || !b.branchId || !(b.totalCost > 0)))
      return [400, { error: 'Complete the treatment and billing details.' }];
    if (!b.draft && !b.documents?.length)
      return [400, { error: 'Upload the invoice or estimate.' }];
    const n = s.nextRef++;
    const status: ApplicationStatus = b.draft ? 'draft' : 'awaiting_patient_consent';
    const r: HospitalRequest = {
      ...req(
        n,
        b.patientLabel ?? 'X',
        b.treatmentCategory || 'Not selected',
        Number(b.totalCost) || 0,
        status,
        0,
        b.branchId || 'br_main',
        me.name,
      ),
      patient: { label: b.patientLabel ?? 'Patient', maskedPhone: b.maskedPhone ?? '••••' },
      billReference: b.billReference || null,
      note: b.note || null,
      documents: b.documents ?? [],
      createdAt: now(),
    };
    s.requests.unshift(r);
    log(me, `${b.draft ? 'Saved a draft' : 'Created'} ${r.reference}`);
    return [201, r];
  });
  route('POST', '/hospital/requests/:id/submit', 'createRequest', (_b, me, p) => {
    const r = findReq(me, p.id!);
    if (!r || r.status !== 'draft') return [409, { error: 'Only drafts can be submitted.' }];
    if (!(r.totalCost > 0) || !r.documents.length)
      return [400, { error: 'Complete the billing details and upload the invoice first.' }];
    Object.assign(r, {
      status: 'awaiting_patient_consent',
      statusNote: notes.awaiting_patient_consent,
      steps: steps('awaiting_patient_consent'),
      updatedAt: now(),
    });
    return [200, r];
  });
  route('POST', '/hospital/requests/:id/resend', 'createRequest', (_b, me, p) => {
    const r = findReq(me, p.id!);
    if (
      !r ||
      !['awaiting_patient_consent', 'awaiting_deposit', 'awaiting_agreement'].includes(r.status)
    )
      return [409, { error: 'There is no link to resend for this request.' }];
    log(me, `Resent the patient link for ${r.reference}`);
    return [200, { message: `We sent the patient a new secure link (${r.patient.maskedPhone}).` }];
  });
  route('POST', '/hospital/requests/:id/info', 'createRequest', (b, me, p) => {
    const r = findReq(me, p.id!);
    if (!r || r.status !== 'more_information')
      return [409, { error: 'No information was requested.' }];
    if (!b.documents?.length) return [400, { error: 'Attach the updated invoice.' }];
    Object.assign(r, {
      documents: [...r.documents, ...b.documents],
      note: b.note || r.note,
      status: 'under_review',
      statusNote: 'Thanks. A reviewer is checking the new document.',
      steps: steps('under_review'),
      updatedAt: now(),
    });
    return [200, r];
  });
  route('POST', '/hospital/requests/:id/cancel', 'createRequest', (b, me, p) => {
    const r = findReq(me, p.id!);
    if (
      !r ||
      [
        'settled',
        'settlement_processing',
        'ready_for_settlement',
        'cancelled',
        'declined',
      ].includes(r.status)
    )
      return [409, { error: 'This request can no longer be cancelled.' }];
    Object.assign(r, {
      status: 'cancelled',
      statusNote: `Cancelled by ${me.name}${b.reason ? `: ${b.reason}` : ''}.`,
      steps: steps('cancelled'),
      updatedAt: now(),
    });
    log(me, `Cancelled ${r.reference}`);
    return [200, r];
  });
  route('GET', '/hospital/settlements', 'settlements', () => [200, s.settlements]);
  route('POST', '/hospital/settlements/:id/retry', 'settlements', (_b, me, p) => {
    const st = s.settlements.find((x) => x.id === p.id);
    if (!st || st.status !== 'failed')
      return [409, { error: 'Only failed settlements can be retried.' }];
    Object.assign(st, { status: 'processing', failureReason: null });
    const r = s.requests.find((x) => x.id === st.requestId)!;
    Object.assign(r, {
      status: 'settlement_processing',
      statusNote: notes.settlement_processing,
      steps: steps('settlement_processing'),
      updatedAt: now(),
    });
    log(me, `Asked to retry settlement for ${st.reference}`);
    return [200, st];
  });
  route('GET', '/hospital/disputes', 'settlements', () => [200, s.disputes]);
  route('POST', '/hospital/disputes', 'settlements', (b, me) => {
    const st = s.settlements.find((x) => x.id === b.settlementId);
    if (!st) return [400, { error: 'Choose a settlement.' }];
    if (!b.issueType || !(b.description?.trim().length >= 10))
      return [400, { error: 'Choose an issue type and describe what happened.' }];
    const d: Dispute = {
      id: id('dp'),
      reference: `DSP-${String(seq).padStart(4, '0')}`,
      settlementId: st.id,
      issueType: b.issueType,
      description: b.description,
      evidence: b.evidence ?? [],
      status: 'open',
      createdAt: now(),
    };
    s.disputes.unshift(d);
    st.status = 'disputed';
    const r = s.requests.find((x) => x.id === st.requestId)!;
    Object.assign(r, {
      status: 'disputed',
      statusNote: notes.disputed,
      steps: steps('disputed'),
      updatedAt: now(),
    });
    log(me, `Raised dispute ${d.reference} for ${st.reference}`);
    return [201, d];
  });
  route('GET', '/hospital/transactions', 'settlements', () => [200, transactions(s)]);
  route('GET', '/hospital/reports', 'reports', (_b, _me, _p, q) => {
    const days = Number(q.get('days') ?? 30);
    const since = Date.now() - days * D;
    const settled = s.settlements.filter(
      (x) => x.status === 'settled' && Date.parse(x.settledAt!) > since,
    );
    return [
      200,
      {
        days,
        settlements: settled.map((x) => ({
          reference: x.reference,
          date: x.settledAt,
          transactionRef: x.transactionRef,
          amount: x.approvedAmount,
          status: x.status,
        })),
        adjustments: s.adjustments.filter((a) => Date.parse(a.date) > since),
        differences: s.settlements
          .filter((x) => x.status === 'failed' || x.status === 'disputed')
          .map((x) => ({
            reference: x.reference,
            transactionRef: x.transactionRef,
            issue: x.failureReason ?? 'Under dispute',
          })),
      },
    ];
  });
  route('GET', '/hospital/staff', 'staff', () => [200, s.staff]);
  route('GET', '/hospital/activity', 'staff', () => [200, s.activity]);
  route('POST', '/hospital/staff', 'staff', (b, me) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email ?? ''))
      return [400, { error: 'Enter a valid work email.' }];
    if (s.staff.some((x) => x.email === b.email))
      return [409, { error: 'This person is already on your team.' }];
    if (!b.role) return [400, { error: 'Choose a role.' }];
    const x: Staff = {
      id: id('hs'),
      name: 'Pending invite',
      email: b.email,
      role: b.role,
      branchId: b.branchId ?? null,
      status: 'invited',
    };
    s.staff.push(x);
    log(me, `Invited ${b.email}`);
    return [201, x];
  });
  route('PATCH', '/hospital/staff/:id', 'staff', (b, me, p) => {
    const x = s.staff.find((y) => y.id === p.id);
    if (!x) return [404, { error: 'Not found' }];
    if (x.id === me.id && ((b.role !== undefined && b.role !== x.role) || b.status === 'disabled'))
      return [409, { error: 'You cannot change your own role or access.' }];
    Object.assign(x, {
      ...(b.role && { role: b.role }),
      ...(b.branchId !== undefined && { branchId: b.branchId }),
      ...(b.status && { status: b.status }),
    });
    log(me, `Updated ${x.email}`);
    return [200, x];
  });
  route('POST', '/hospital/staff/:id/resend', 'staff', (_b, me, p) => {
    const x = s.staff.find((y) => y.id === p.id);
    if (!x || x.status !== 'invited')
      return [409, { error: 'Only pending invites can be resent.' }];
    log(me, `Resent invite to ${x.email}`);
    return [200, { message: `Invite resent to ${x.email}.` }];
  });
  route('GET', '/hospital/profile', 'profile', () => [200, s.org]);
  route('POST', '/hospital/profile/change-request', 'profile', (b, me) => {
    if (!(b.text?.trim().length >= 10)) return [400, { error: 'Describe the change you need.' }];
    s.changeRequests.push(b.text);
    log(me, 'Requested a profile change');
    return [
      201,
      {
        message:
          'Change request sent. TrustLayer operations will review it within 2 business days.',
      },
    ];
  });
  route('GET', '/hospital/agreement', 'agreement', () => [200, agreement]);
  route('GET', '/hospital/notices', null, () => [200, s.notices]);
  route(
    'POST',
    '/hospital/notices/read',
    null,
    () => (s.notices.forEach((n) => (n.unread = false)), [204, null]),
  );
  route('POST', '/hospital/ask', null, (b): [number, AskAnswer] => {
    const hit = answers.find(([re]) => re.test(b.question ?? ''));
    return [
      200,
      hit
        ? {
            kind: /never shared/.test(hit[1]) ? 'out_of_scope' : 'answer',
            text: hit[1],
            sources: ['Hospital agreement v1.2', 'Request status'],
            followUps: ['When will a settlement arrive?', 'How do I fix a failed settlement?'],
          }
        : {
            kind: 'handoff',
            text: 'I can only explain request status, settlements and next steps. For anything else, contact TrustLayer support at hospitals@trustlayer.example.',
            sources: [],
            followUps: ['Why is a request awaiting patient consent?'],
          },
    ];
  });

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.toString());
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    await new Promise((r) => setTimeout(r, latency));
    advance(s);

    if (method === 'POST' && url.pathname === '/hospital/auth/login') {
      const me = s.staff.find(
        (x) =>
          x.email.toLowerCase() ===
          String(body.email ?? '')
            .trim()
            .toLowerCase(),
      );
      if (!me || body.password !== mockHospitalAccounts.password)
        return json(401, { error: 'Email or password is incorrect.' });
      if (me.status !== 'active')
        return json(403, {
          error: 'Your access is not active. Contact your hospital administrator.',
        });
      const t = `htok_${Math.random().toString(36).slice(2)}`;
      tokens.set(t, me.id);
      save();
      return json(200, {
        accessToken: t,
        refreshToken: `r_${t}`,
        expiresIn: 3600,
        staff: me,
        hospital: { id: s.org.id, name: s.org.name, branches: s.org.branches },
      });
    }
    const header = new Headers(init?.headers).get('Authorization') ?? '';
    const me = s.staff.find((x) => x.id === tokens.get(header.replace('Bearer ', '')));
    if (!me) return json(401, { error: 'Your session has ended. Sign in again.' });

    for (const [m, re, area, h] of routes) {
      const match = m === method ? re.exec(url.pathname) : null;
      if (!match) continue;
      if (area && !canOpen(me.role, area))
        return json(403, { error: 'Your role does not have access to this.' });
      if (url.pathname === '/hospital/auth/logout') tokens.delete(header.replace('Bearer ', ''));
      const [status, payload] = h(body, me, match.groups ?? {}, url.searchParams);
      save();
      return json(status, payload);
    }
    return json(404, { error: 'Not found' });
  }) as typeof fetch;
}

function json(status: number, payload: unknown) {
  return new Response(status === 204 ? null : JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
