/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  AdminApplication,
  AdminArea,
  AdminHospital,
  AdminInstitution,
  AdminSettlement,
  AdminStaff,
  AuditEntry,
  Consumer,
  Finance,
  RepaymentAccount,
  Risk,
} from '@trustlayer/types';
import { adminCan } from '@trustlayer/types';
import type { MockStorage } from './mock';

/** Demo sign-ins for the admin console. Same password for all; the two-step code is 123456. */
export const mockAdminAccounts = {
  password: 'TrustLayer1',
  code: '123456',
  operations: 'ops@trustlayer.example',
  risk_finance: 'finance@trustlayer.example',
  super_admin: 'super@trustlayer.example',
};

const H = 3_600_000;
const D = 24 * H;
const at = (o: number) => new Date(Date.now() + o).toISOString();
const now = () => new Date().toISOString();
let seq = 900;
const id = (p: string) => `${p}_${++seq}`;

type Notice = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  unread: boolean;
  href: string | null;
};
type State = {
  staff: AdminStaff[];
  consumers: Consumer[];
  hospitals: AdminHospital[];
  institutions: AdminInstitution[];
  applications: AdminApplication[];
  settlements: AdminSettlement[];
  repayments: RepaymentAccount[];
  limits: Risk['limits'];
  audit: AuditEntry[];
  notices: Notice[];
  disputes: number;
};

const docs = (
  statuses: Array<AdminHospital['documents'][number]['status']>,
  names: string[],
  files: string[],
) => names.map((name, i) => ({ name, file: files[i]!, status: statuses[i]! }));
const hospitalDocNames = [
  'CAC registration',
  'Facility licence',
  'Representative ID',
  'Settlement account proof',
];
const hospitalFiles = ['cac.pdf', 'licence.pdf', 'id.pdf', 'proof.pdf'];
const instDocNames = [
  'CBN licence',
  'CAC registration',
  'Data protection registration',
  'Signed data processing agreement',
];
const instFiles = ['cbn-licence.pdf', 'cac.pdf', 'ndpc.pdf', 'dpa.pdf'];

function schedule(
  financed: number,
  months: number,
  paid: number,
  overdueFrom: number | null,
): RepaymentAccount['instalments'] {
  const each = Math.round((financed * 1.05) / months);
  return Array.from({ length: months }, (_, i) => ({
    n: i + 1,
    due: at((i - paid) * 30 * D + (overdueFrom !== null ? -overdueFrom * D : 5 * D)),
    amount: each,
    status:
      i < paid ? 'paid' : i === paid ? (overdueFrom !== null ? 'overdue' : 'due') : 'upcoming',
  }));
}

function seed(): State {
  const staff: AdminStaff[] = [
    {
      id: 'as_1',
      name: 'Sample Operator',
      email: mockAdminAccounts.operations,
      role: 'operations',
      status: 'active',
      lastActiveAt: now(),
    },
    {
      id: 'as_2',
      name: 'Sample Finance',
      email: mockAdminAccounts.risk_finance,
      role: 'risk_finance',
      status: 'active',
      lastActiveAt: at(-3 * H),
    },
    {
      id: 'as_3',
      name: 'Sample Super',
      email: mockAdminAccounts.super_admin,
      role: 'super_admin',
      status: 'active',
      lastActiveAt: at(-1 * D),
    },
    {
      id: 'as_4',
      name: 'Sample Ops',
      email: 'ops2@trustlayer.example',
      role: 'operations',
      status: 'active',
      lastActiveAt: at(-2 * H),
    },
  ];
  const names = [
    'Adaeze Okafor',
    'Kunle Ade',
    'Grace Eze',
    'Musa Bello',
    'Sade Johnson',
    'Obinna Okafor',
    'Halima Yusuf',
    'Femi Bakare',
    'Ngozi Nnaji',
    'Ibrahim Lawal',
  ];
  const consumers: Consumer[] = names.map((name, i) => ({
    id: `cu_${i + 1}`,
    name,
    maskedPhone: `+234 •••• ••${String(4321 + i * 111).slice(-2)}`,
    maskedEmail: i % 3 ? `${name.split(' ')[0]!.toLowerCase()[0]}•••@example.com` : null,
    spaces: i % 4 === 0 ? ['credit', 'health'] : i % 2 ? ['health'] : ['credit'],
    identity: i === 3 ? 'in_review' : i === 6 ? 'basic' : 'full',
    status: i === 8 ? 'suspended' : 'active',
    joinedAt: at(-(20 + i * 9) * D),
    lastActiveAt: at(-(i * 7) * H),
    devices: 1 + (i % 3),
    consents: [
      { purpose: 'Identity verification', granted: true, at: at(-(20 + i * 9) * D) },
      { purpose: 'Bank transactions', granted: i % 3 !== 2, at: at(-(18 + i * 9) * D) },
      { purpose: 'Share with lenders', granted: i % 2 === 0, at: at(-(10 + i * 4) * D) },
    ],
    flags:
      i === 8
        ? ['Several failed PIN attempts from new devices']
        : i === 3
          ? ['Name on BVN differs from NIN']
          : [],
  }));
  const hospitals: AdminHospital[] = [
    {
      id: 'ho_1',
      name: 'Crystalline Medicare',
      city: 'Lagos',
      branches: 2,
      status: 'pending_review',
      submittedAt: at(-19 * D),
      agreementSigned: false,
      documents: docs(
        ['verified', 'needs_check', 'verified', 'needs_check'],
        hospitalDocNames,
        hospitalFiles,
      ),
      decisionNote: null,
      activeRequests: 0,
    },
    {
      id: 'ho_2',
      name: 'Sample Hospital A',
      city: 'Abuja',
      branches: 3,
      status: 'active',
      submittedAt: at(-120 * D),
      agreementSigned: true,
      documents: docs(
        ['verified', 'verified', 'verified', 'verified'],
        hospitalDocNames,
        hospitalFiles,
      ),
      decisionNote: null,
      activeRequests: 42,
    },
    {
      id: 'ho_3',
      name: 'Sample Hospital B',
      city: 'Ibadan',
      branches: 1,
      status: 'pending_review',
      submittedAt: at(-4 * D),
      agreementSigned: true,
      documents: docs(
        ['verified', 'verified', 'needs_check', 'verified'],
        hospitalDocNames,
        hospitalFiles,
      ),
      decisionNote: null,
      activeRequests: 0,
    },
    {
      id: 'ho_4',
      name: 'Sample Hospital C',
      city: 'Port Harcourt',
      branches: 2,
      status: 'documents_requested',
      submittedAt: at(-9 * D),
      agreementSigned: false,
      documents: docs(
        ['verified', 'requested', 'verified', 'requested'],
        hospitalDocNames,
        hospitalFiles,
      ),
      decisionNote: 'Facility licence expired; settlement letter unsigned.',
      activeRequests: 0,
    },
    {
      id: 'ho_5',
      name: 'Lagos Island Clinic',
      city: 'Lagos',
      branches: 1,
      status: 'active',
      submittedAt: at(-200 * D),
      agreementSigned: true,
      documents: docs(
        ['verified', 'verified', 'verified', 'verified'],
        hospitalDocNames,
        hospitalFiles,
      ),
      decisionNote: null,
      activeRequests: 18,
    },
  ];
  const institutions: AdminInstitution[] = [
    {
      id: 'in_1',
      name: 'Sample Institution',
      licence: 'Microfinance bank',
      status: 'active',
      submittedAt: at(-90 * D),
      plan: 'Plan B',
      documents: docs(['verified', 'verified', 'verified', 'verified'], instDocNames, instFiles),
      decisionNote: null,
      assessmentsThisMonth: 1284,
    },
    {
      id: 'in_2',
      name: 'Sample Lender',
      licence: 'Finance company',
      status: 'pending_review',
      submittedAt: at(-3 * D),
      plan: 'Plan A',
      documents: docs(['verified', 'verified', 'needs_check', 'verified'], instDocNames, instFiles),
      decisionNote: null,
      assessmentsThisMonth: 0,
    },
    {
      id: 'in_3',
      name: 'Sample Bank',
      licence: 'Commercial bank',
      status: 'pending_review',
      submittedAt: at(-1 * D),
      plan: 'Plan C',
      documents: docs(
        ['verified', 'needs_check', 'needs_check', 'verified'],
        instDocNames,
        instFiles,
      ),
      decisionNote: null,
      assessmentsThisMonth: 0,
    },
  ];
  const app = (
    n: number,
    hospital: string,
    total: number,
    rec: 'approve' | 'review' | 'decline',
    conf: number,
    ageH: number,
    status: AdminApplication['status'] = 'under_review',
    owner: string | null = null,
  ): AdminApplication => ({
    id: `ap_${n}`,
    reference: `HF-0000-${String(n).padStart(4, '0')}`,
    hospital,
    patientRef: `PT-${String(1000 + n * 7)}`,
    status,
    treatmentTotal: total,
    contribution: Math.round((total * 0.16) / 1000) * 1000,
    financed: total - Math.round((total * 0.16) / 1000) * 1000,
    months: total > 1_000_000 ? 12 : 6,
    submittedAt: at(-ageH * H),
    ai: {
      recommendation: rec,
      confidence: conf,
      model: 'v0.4 (sample)',
      freshness: 'Updated 2 hours ago',
    },
    supporting: [
      { label: 'Identity verified', ok: true, detail: 'NIN and BVN matched on 12 Nov' },
      {
        label: 'Income and obligations from connected sources',
        ok: rec !== 'decline',
        detail:
          rec === 'decline'
            ? 'Income irregular in 3 of 6 months'
            : '6 months of salary deposits; 2 recurring obligations',
      },
      {
        label: 'Billing invoice on file',
        ok: true,
        detail: 'Invoice from the hospital matches the request amount',
      },
    ],
    owner,
    notes: [],
  });
  const applications = [
    app(1, 'Crystalline Medicare', 2_200_000, 'approve', 72, 2),
    app(9, 'Sample Hospital A', 1_800_000, 'review', 54, 30, 'escalated', 'Sample Ops'),
    app(11, 'Lagos Island Clinic', 450_000, 'approve', 81, 5),
    app(12, 'Sample Hospital A', 980_000, 'decline', 63, 8),
    app(13, 'Lagos Island Clinic', 320_000, 'approve', 77, 20),
    app(14, 'Sample Hospital A', 610_000, 'review', 49, 26, 'more_information', 'Sample Operator'),
  ];
  const st = (
    n: number,
    req: string,
    hospital: string,
    amount: number,
    status: AdminSettlement['status'],
    conds: [boolean, boolean, boolean],
    ageH: number,
    failure: string | null = null,
  ): AdminSettlement => ({
    id: `se_${n}`,
    txRef: `TX-${String(n).padStart(4, '0')}`,
    requestRef: req,
    hospital,
    amount,
    status,
    conditions: {
      depositConfirmed: conds[0],
      agreementSigned: conds[1],
      accountVerified: conds[2],
    },
    failureReason: failure,
    createdAt: at(-ageH * H),
    settledAt: status === 'settled' ? at(-(ageH - 2) * H) : null,
    events: [
      { at: at(-ageH * H), text: 'Settlement created after deposit confirmation' },
      ...(status === 'failed'
        ? [{ at: at(-(ageH - 1) * H), text: `Bank response: ${failure}` }]
        : []),
      ...(status === 'settled'
        ? [{ at: at(-(ageH - 2) * H), text: 'Bank confirmed credit to hospital account' }]
        : []),
    ],
    approvedBy: ['processing', 'settled', 'failed'].includes(status) ? 'Sample Finance' : null,
  });
  const settlements = [
    st(
      1,
      'HF-0000-0002',
      'Sample Hospital A',
      400_000,
      'failed',
      [true, true, false],
      5,
      'Account name mismatch (bank code 26)',
    ),
    st(
      2,
      'HF-0000-0005',
      'Lagos Island Clinic',
      520_000,
      'awaiting_approval',
      [true, true, true],
      3,
    ),
    st(
      3,
      'HF-0000-0006',
      'Sample Hospital A',
      270_000,
      'awaiting_approval',
      [true, false, true],
      6,
    ),
    st(
      4,
      'HF-0000-0007',
      'Lagos Island Clinic',
      720_000,
      'awaiting_approval',
      [true, true, true],
      9,
    ),
    st(0, 'HF-0000-0003', 'Sample Hospital A', 500_000, 'settled', [true, true, true], 50),
    st(5, 'HF-0000-0010', 'Lagos Island Clinic', 360_000, 'processing', [true, true, true], 1),
  ];
  const acct = (
    n: number,
    ref: string,
    hospital: string,
    financed: number,
    months: number,
    paid: number,
    overdue: number | null,
    status: RepaymentAccount['status'] = overdue !== null ? 'overdue' : 'current',
  ): RepaymentAccount => {
    const ins = schedule(financed, months, paid, overdue);
    const outstanding = ins.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount, 0);
    return {
      id: `ra_${n}`,
      reference: ref,
      patientRef: `PT-${String(1000 + n * 7)}`,
      hospital,
      financed,
      outstanding,
      nextDue: ins.find((i) => i.status !== 'paid')?.due ?? null,
      daysOverdue: overdue ?? 0,
      status,
      instalments: ins,
      contacts: overdue
        ? [
            { at: at(-5 * D), by: 'System', channel: 'SMS', note: 'Payment reminder sent' },
            { at: at(-2 * D), by: 'Sample Ops', channel: 'Call', note: 'No answer' },
          ]
        : [],
      arrangement: null,
    };
  };
  const repayments = [
    acct(8, 'HF-0000-0008', 'Sample Hospital A', 840_000, 6, 2, 12),
    acct(2, 'HF-0000-0002', 'Lagos Island Clinic', 400_000, 5, 2, null),
    acct(3, 'HF-0000-0003', 'Sample Hospital A', 400_000, 6, 4, null),
    acct(15, 'HF-0000-0015', 'Lagos Island Clinic', 640_000, 12, 10, 34),
    acct(16, 'HF-0000-0016', 'Sample Hospital A', 300_000, 3, 3, null, 'repaid'),
    acct(17, 'HF-0000-0017', 'Sample Hospital A', 650_000, 6, 1, 4),
  ];
  return {
    staff,
    consumers,
    hospitals,
    institutions,
    applications,
    settlements,
    repayments,
    limits: { maxPerHospital: 10_000_000, maxPerRequest: 5_000_000, parLimit: 6 },
    audit: [
      ['admin_action', 'Sample Ops', 'Approved application', 'HF-0000-0001', 'success', -0.3],
      ['admin_action', 'Sample Finance', 'Initiated settlement', 'HF-0000-0003', 'success', -0.5],
      ['access', 'Sample Ops', 'Viewed assessment', 'HF-0000-0002', 'logged', -1],
      [
        'consent',
        'PT-1056',
        'Granted bank transactions consent',
        'Sample Institution',
        'logged',
        -2,
      ],
      ['consent', 'PT-1014', 'Revoked share with lenders', 'Sample Lender', 'logged', -6],
      ['access', 'Sample Institution', 'Opened report', 'AS-0000-0018', 'logged', -3],
      [
        'incident',
        'System',
        'Webhook endpoint failing for Sample Institution',
        'INC-0004',
        'failed',
        -3,
      ],
      [
        'admin_action',
        'Sample Super',
        'Changed role for ops2@trustlayer.example',
        'Staff',
        'success',
        -30,
      ],
    ].map(([kind, actor, action, subject, result, h], i) => ({
      id: `au_${i}`,
      at: at((h as number) * H),
      kind: kind as AuditEntry['kind'],
      actor: actor as string,
      action: action as string,
      subject: subject as string,
      result: result as AuditEntry['result'],
    })),
    notices: [
      {
        id: 'an_1',
        title: 'Settlement failed',
        body: 'TX-0001 to Sample Hospital A was rejected by the bank.',
        createdAt: at(-5 * H),
        unread: true,
        href: '/settlements/se_1',
      },
      {
        id: 'an_2',
        title: 'Application escalated',
        body: 'HF-0000-0009 needs a senior decision.',
        createdAt: at(-6 * H),
        unread: true,
        href: '/applications/ap_9',
      },
      {
        id: 'an_3',
        title: 'New hospital application',
        body: 'Sample Hospital B submitted documents.',
        createdAt: at(-4 * D),
        unread: false,
        href: '/hospitals/ho_3',
      },
    ],
    disputes: 3,
  };
}

function advance(s: State) {
  for (const x of s.settlements) {
    const last = x.events[x.events.length - 1];
    if (
      x.status === 'processing' &&
      x.id !== 'se_5' &&
      last &&
      Date.now() - Date.parse(last.at) > 5000
    ) {
      Object.assign(x, { status: 'settled', settledAt: now() });
      x.events.push({ at: now(), text: 'Bank confirmed credit to hospital account' });
    }
  }
}

function overview(s: State) {
  const pendingApps = s.applications.filter((a) => a.status === 'under_review');
  const queue = [
    ...s.applications
      .filter((a) => ['under_review', 'escalated'].includes(a.status))
      .map((a) => ({
        id: a.id,
        item: a.reference,
        type: a.status === 'escalated' ? 'Escalated application' : 'Application review',
        ageHours: Math.round((Date.now() - Date.parse(a.submittedAt)) / H),
        owner: a.owner,
        href: `/applications/${a.id}`,
      })),
    ...s.settlements
      .filter((x) => ['failed', 'investigating'].includes(x.status))
      .map((x) => ({
        id: x.id,
        item: x.txRef,
        type: 'Failed settlement',
        ageHours: Math.round((Date.now() - Date.parse(x.createdAt)) / H),
        owner: x.status === 'investigating' ? 'Sample Finance' : null,
        href: `/settlements/${x.id}`,
      })),
    ...s.hospitals
      .filter((h) => h.status === 'pending_review')
      .map((h) => ({
        id: h.id,
        item: h.name,
        type: 'Hospital onboarding',
        ageHours: Math.round((Date.now() - Date.parse(h.submittedAt)) / H),
        owner: null,
        href: `/hospitals/${h.id}`,
      })),
    ...s.repayments
      .filter((r) => r.status === 'overdue' && r.daysOverdue >= 10)
      .map((r) => ({
        id: r.id,
        item: r.reference,
        type: 'Overdue account',
        ageHours: r.daysOverdue * 24,
        owner: 'Sample Ops',
        href: `/repayments/${r.id}`,
      })),
  ].sort((a, b) => b.ageHours - a.ageHours);
  return {
    counts: {
      applicationsToReview: pendingApps.length,
      escalated: s.applications.filter((a) => a.status === 'escalated').length,
      settlementsToApprove: s.settlements.filter((x) => x.status === 'awaiting_approval').length,
      failedSettlements: s.settlements.filter((x) => ['failed', 'investigating'].includes(x.status))
        .length,
      overdueAccounts: s.repayments.filter((r) => r.status === 'overdue').length,
      par: risk(s).par,
      hospitalApplications: s.hospitals.filter((h) =>
        ['pending_review', 'documents_requested'].includes(h.status),
      ).length,
      institutionApplications: s.institutions.filter((i) => i.status === 'pending_review').length,
      openDisputes: s.disputes,
    },
    queue,
  };
}

function risk(s: State): Risk {
  const live = s.repayments.filter((r) => r.status !== 'repaid');
  const outstanding = live.reduce((a, r) => a + r.outstanding, 0);
  const overdue = live.filter((r) => r.status === 'overdue');
  const overdueBal = overdue.reduce((a, r) => a + r.outstanding, 0);
  const par =
    Math.round(
      (overdue.filter((r) => r.daysOverdue > 30).reduce((a, r) => a + r.outstanding, 0) /
        (outstanding || 1)) *
        1000,
    ) / 10;
  const byH = new Map<string, number>();
  live.forEach((r) => byH.set(r.hospital, (byH.get(r.hospital) ?? 0) + r.outstanding));
  const byHospital = [...byH.entries()]
    .map(([label, v]) => ({ label, share: Math.round((v / (outstanding || 1)) * 100) }))
    .sort((a, b) => b.share - a.share);
  const breaches = [
    ...[...byH.entries()]
      .filter(([, v]) => v > s.limits.maxPerHospital)
      .map(([h]) => `${h} is above the per-hospital limit`),
    ...(par > s.limits.parLimit
      ? [`Portfolio at risk ${par}% is above the ${s.limits.parLimit}% limit`]
      : []),
  ];
  return {
    outstanding,
    activeAccounts: live.length,
    overdue: overdueBal,
    overdueAccounts: overdue.length,
    capitalAvailable: 21_500_000,
    par,
    byHospital,
    bySegment: [
      { label: 'Salaried, 1 obligation or fewer', share: 50 },
      { label: 'Salaried, 2 or more obligations', share: 30 },
      { label: 'Self-employed', share: 20 },
    ],
    limits: s.limits,
    breaches,
  };
}

function finance(s: State): Finance {
  const settled = s.settlements.filter((x) => x.status === 'settled');
  const disbursed = settled.reduce((a, x) => a + x.amount, 0) + 48_200_000;
  const collected =
    21_800_000 +
    s.repayments.reduce(
      (a, r) =>
        a + r.instalments.filter((i) => i.status === 'paid').reduce((b, i) => b + i.amount, 0),
      0,
    );
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    capital: 80_000_000,
    disbursed,
    collected,
    fees: Math.round(disbursed * 0.05),
    receivable: risk(s).outstanding,
    monthly: months.map((m, i) => ({
      month: m,
      disbursed: 6 + i * 1.4 + (i % 2),
      collected: 3 + i * 1.1,
    })),
    ledger: [
      ...settled.map((x) => ({
        id: `lg_${x.id}`,
        date: x.settledAt!,
        description: `Settlement ${x.txRef} to ${x.hospital}`,
        account: 'Hospital settlements',
        debit: x.amount,
        credit: 0,
      })),
      {
        id: 'lg_c1',
        date: at(-1 * D),
        description: 'Instalments collected (batch 12)',
        account: 'Repayments',
        debit: 0,
        credit: 1_284_500,
      },
      {
        id: 'lg_f1',
        date: at(-2 * D),
        description: 'Service fees recognised',
        account: 'Fee income',
        debit: 0,
        credit: 212_000,
      },
      {
        id: 'lg_c2',
        date: at(-8 * D),
        description: 'Instalments collected (batch 11)',
        account: 'Repayments',
        debit: 0,
        credit: 1_102_000,
      },
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    reconciliation: {
      matched: 142,
      unmatched: s.settlements.filter((x) => x.status === 'failed').length,
      lastRun: at(-1 * H),
    },
  };
}

export function createAdminMockFetch(
  opts: { latencyMs?: number; storage?: MockStorage } = {},
): typeof fetch {
  const latency = opts.latencyMs ?? 350;
  let s: State;
  const tokens = new Map<string, string>();
  const challenges = new Map<string, string>();
  try {
    const d = JSON.parse(opts.storage?.load() ?? '');
    s = d.s;
    d.tokens.forEach(([k, v]: [string, string]) => tokens.set(k, v));
  } catch {
    s = seed();
  }
  const save = () => opts.storage?.save(JSON.stringify({ s, tokens: [...tokens] }));
  type Me = AdminStaff;
  type Handler = (
    b: any,
    me: Me,
    p: Record<string, string>,
    q: URLSearchParams,
  ) => [number, unknown];
  const routes: Array<[string, RegExp, AdminArea | null, Handler]> = [];
  const route = (m: string, path: string, area: AdminArea | null, h: Handler) =>
    routes.push([m, new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), area, h]);
  const audit = (
    me: Me,
    action: string,
    subject: string,
    result: AuditEntry['result'] = 'success',
    kind: AuditEntry['kind'] = 'admin_action',
  ) => s.audit.unshift({ id: id('au'), at: now(), kind, actor: me.name, action, subject, result });
  const reason = (b: any, min = 5) => typeof b.reason === 'string' && b.reason.trim().length >= min;

  route('GET', '/admin/me', null, (_b, me) => [200, { staff: me }]);
  route('POST', '/admin/auth/logout', null, () => [204, null]);
  route('GET', '/admin/overview', 'overview', () => [200, overview(s)]);
  // Users
  route('GET', '/admin/users', 'users', (_b, me, _p, q) => {
    const t = (q.get('q') ?? '').toLowerCase();
    if (t) audit(me, `Searched users for "${t}"`, 'Users', 'logged', 'access');
    return [
      200,
      s.consumers.filter(
        (c) => !t || `${c.name} ${c.maskedPhone} ${c.id}`.toLowerCase().includes(t),
      ),
    ];
  });
  route('GET', '/admin/users/:id', 'users', (_b, me, p) => {
    const c = s.consumers.find((x) => x.id === p.id);
    if (!c) return [404, { error: 'User not found' }];
    audit(me, 'Viewed user profile', c.id, 'logged', 'access');
    return [200, c];
  });
  route('POST', '/admin/users/:id/status', 'users', (b, me, p) => {
    const c = s.consumers.find((x) => x.id === p.id);
    if (!c) return [404, { error: 'User not found' }];
    if (!reason(b)) return [400, { error: 'Give a reason. It is recorded in the audit log.' }];
    c.status = b.status === 'suspended' ? 'suspended' : 'active';
    audit(me, `${c.status === 'suspended' ? 'Suspended' : 'Restored'} user: ${b.reason}`, c.id);
    return [200, c];
  });
  route('POST', '/admin/users/:id/sign-out', 'users', (_b, me, p) => {
    const c = s.consumers.find((x) => x.id === p.id);
    if (!c) return [404, { error: 'User not found' }];
    c.devices = 0;
    audit(me, 'Signed user out of all devices', c.id);
    return [200, c];
  });
  // Hospitals and institutions share the review flow
  for (const [kind, list, area] of [
    ['hospitals', () => s.hospitals, 'hospitals'],
    ['institutions', () => s.institutions, 'institutions'],
  ] as const) {
    route('GET', `/admin/${kind}`, area, () => [200, list()]);
    route('GET', `/admin/${kind}/:id`, area, (_b, _me, p) => {
      const x = (list() as Array<AdminHospital | AdminInstitution>).find((y) => y.id === p.id);
      return x ? [200, x] : [404, { error: 'Not found' }];
    });
    route('POST', `/admin/${kind}/:id/documents`, area, (b, me, p) => {
      const x = (list() as Array<AdminHospital | AdminInstitution>).find((y) => y.id === p.id);
      const d = x?.documents.find((y) => y.name === b.name);
      if (!x || !d) return [404, { error: 'Document not found' }];
      d.status = b.status;
      audit(me, `Marked ${d.name} as ${b.status.replace('_', ' ')}`, x.name);
      return [200, x];
    });
    route('POST', `/admin/${kind}/:id/decision`, area, (b, me, p) => {
      const x = (list() as Array<AdminHospital | AdminInstitution>).find((y) => y.id === p.id);
      if (!x) return [404, { error: 'Not found' }];
      if (b.decision === 'approve') {
        if (x.documents.some((d) => d.status !== 'verified'))
          return [409, { error: 'Verify every document before approving.' }];
        x.status = 'active';
      } else if (b.decision === 'reject') {
        if (!reason(b)) return [400, { error: 'A reason is required to reject.' }];
        x.status = 'rejected';
      } else if (b.decision === 'request_documents') {
        if (!b.documents?.length)
          return [400, { error: 'Choose at least one document to request.' }];
        x.documents.forEach((d) => b.documents.includes(d.name) && (d.status = 'requested'));
        x.status = 'documents_requested';
      } else if (b.decision === 'suspend') {
        if (!reason(b)) return [400, { error: 'A reason is required to suspend.' }];
        x.status = 'suspended';
      } else return [400, { error: 'Unknown decision' }];
      x.decisionNote = b.reason?.trim() || x.decisionNote;
      const verb = {
        approve: 'Approved',
        reject: 'Rejected',
        request_documents: 'Requested documents from',
        suspend: 'Suspended',
      }[b.decision as string];
      audit(
        me,
        `${verb} ${kind === 'hospitals' ? 'hospital' : 'institution'}${b.reason ? `: ${b.reason}` : ''}`,
        x.name,
      );
      return [200, x];
    });
  }
  // Applications
  route('GET', '/admin/applications', 'applications', () => [200, s.applications]);
  route('GET', '/admin/applications/:id', 'applications', (_b, me, p) => {
    const a = s.applications.find((x) => x.id === p.id);
    if (!a) return [404, { error: 'Application not found' }];
    audit(me, 'Viewed assessment', a.reference, 'logged', 'access');
    return [200, a];
  });
  route('POST', '/admin/applications/:id/decision', 'applications', (b, me, p) => {
    const a = s.applications.find((x) => x.id === p.id);
    if (!a) return [404, { error: 'Application not found' }];
    if (['approved', 'declined'].includes(a.status))
      return [409, { error: 'This application already has a decision.' }];
    if (a.financed > s.limits.maxPerRequest && b.decision === 'approve' && me.role === 'operations')
      return [
        403,
        {
          error: `Above the ₦${s.limits.maxPerRequest.toLocaleString('en-NG')} per-request limit. Escalate to risk and finance.`,
        },
      ];
    const map: Record<string, AdminApplication['status']> = {
      approve: 'approved',
      decline: 'declined',
      escalate: 'escalated',
      request_information: 'more_information',
    };
    const next = map[b.decision];
    if (!next) return [400, { error: 'Unknown decision' }];
    if (b.decision !== 'approve' && !reason(b))
      return [
        400,
        {
          error: 'Add a note. It is recorded and, for information requests, sent to the hospital.',
        },
      ];
    a.status = next;
    a.owner = b.decision === 'escalate' ? null : me.name;
    if (b.reason) a.notes.push({ by: me.name, text: b.reason.trim(), at: now() });
    audit(
      me,
      `${b.decision === 'request_information' ? 'Requested information on' : b.decision === 'escalate' ? 'Escalated' : b.decision === 'approve' ? 'Approved' : 'Declined'} application`,
      a.reference,
    );
    return [200, a];
  });
  route('POST', '/admin/applications/:id/assign', 'applications', (_b, me, p) => {
    const a = s.applications.find((x) => x.id === p.id);
    if (!a) return [404, { error: 'Application not found' }];
    a.owner = me.name;
    audit(me, 'Took ownership of application', a.reference);
    return [200, a];
  });
  // Settlements
  route('GET', '/admin/settlements', 'settlements', () => [200, s.settlements]);
  route('GET', '/admin/settlements/:id', 'settlements', (_b, _me, p) => {
    const x = s.settlements.find((y) => y.id === p.id);
    return x ? [200, x] : [404, { error: 'Settlement not found' }];
  });
  route('POST', '/admin/settlements/:id/approve', 'approveSettlement', (_b, me, p) => {
    const x = s.settlements.find((y) => y.id === p.id);
    if (!x || x.status !== 'awaiting_approval')
      return [409, { error: 'Only settlements awaiting approval can be approved.' }];
    if (!Object.values(x.conditions).every(Boolean))
      return [
        409,
        {
          error:
            'All conditions must be met: deposit confirmed, agreement signed and account verified.',
        },
      ];
    Object.assign(x, { status: 'processing', approvedBy: me.name });
    x.events.push({ at: now(), text: `Approved by ${me.name}; transfer sent to bank` });
    audit(me, 'Initiated settlement', x.requestRef);
    return [200, x];
  });
  route('POST', '/admin/settlements/:id/investigate', 'settlements', (b, me, p) => {
    const x = s.settlements.find((y) => y.id === p.id);
    if (!x || !['failed', 'investigating'].includes(x.status))
      return [409, { error: 'Only failed settlements can be investigated.' }];
    if (b.action === 'start') x.status = 'investigating';
    if (b.action === 'note' && reason(b))
      x.events.push({ at: now(), text: `${me.name}: ${b.reason.trim()}` });
    if (b.action === 'retry') {
      if (!x.conditions.accountVerified)
        return [409, { error: 'Verify the hospital account first.' }];
      x.status = 'processing';
      x.failureReason = null;
      x.events.push({ at: now(), text: `Retried by ${me.name}` });
    }
    if (b.action === 'verify_account') {
      x.conditions.accountVerified = true;
      x.events.push({ at: now(), text: `${me.name} confirmed the account name with the hospital` });
    }
    audit(me, `Settlement investigation: ${b.action}`, x.txRef);
    return [200, x];
  });
  // Repayments
  route('GET', '/admin/repayments', 'repayments', () => [200, s.repayments]);
  route('GET', '/admin/repayments/:id', 'repayments', (_b, _me, p) => {
    const x = s.repayments.find((y) => y.id === p.id);
    return x ? [200, x] : [404, { error: 'Account not found' }];
  });
  route('POST', '/admin/repayments/:id/contact', 'repayments', (b, me, p) => {
    const x = s.repayments.find((y) => y.id === p.id);
    if (!x) return [404, { error: 'Account not found' }];
    if (!b.channel || !(b.note?.trim().length >= 3))
      return [400, { error: 'Choose a channel and add a short note.' }];
    x.contacts.unshift({ at: now(), by: me.name, channel: b.channel, note: b.note.trim() });
    audit(me, `Logged ${b.channel.toLowerCase()} contact`, x.reference);
    return [200, x];
  });
  route('POST', '/admin/repayments/:id/arrangement', 'repayments', (b, me, p) => {
    const x = s.repayments.find((y) => y.id === p.id);
    if (!x || x.status !== 'overdue')
      return [409, { error: 'Only overdue accounts can get an arrangement.' }];
    if (!b.newDate || Date.parse(b.newDate) < Date.now() || !reason(b))
      return [400, { error: 'Choose a future date and give a reason.' }];
    x.arrangement = { newDate: new Date(b.newDate).toISOString(), note: b.reason.trim() };
    x.status = 'arrangement';
    audit(me, `Agreed payment arrangement to ${b.newDate}`, x.reference);
    return [200, x];
  });
  route('POST', '/admin/repayments/:id/remind', 'repayments', (_b, me, p) => {
    const x = s.repayments.find((y) => y.id === p.id);
    if (!x) return [404, { error: 'Account not found' }];
    x.contacts.unshift({
      at: now(),
      by: 'System',
      channel: 'SMS',
      note: `Reminder sent by ${me.name}`,
    });
    return [200, x];
  });
  // Risk, finance, audit
  route('GET', '/admin/risk', 'risk', () => [200, risk(s)]);
  route('PUT', '/admin/risk/limits', 'editLimits', (b, me) => {
    const n = (v: unknown) => Number(v);
    if (!(n(b.maxPerHospital) > 0 && n(b.maxPerRequest) > 0 && n(b.parLimit) > 0))
      return [400, { error: 'Enter positive numbers for every limit.' }];
    if (n(b.maxPerRequest) > n(b.maxPerHospital))
      return [
        400,
        { error: 'The per-request limit cannot be higher than the per-hospital limit.' },
      ];
    if (!reason(b, 10)) return [400, { error: 'Explain the change in at least 10 characters.' }];
    const before = { ...s.limits };
    const fmt = (l: Risk['limits']) =>
      `₦${l.maxPerHospital.toLocaleString('en-NG')} per hospital, ₦${l.maxPerRequest.toLocaleString('en-NG')} per request, ${l.parLimit}% PAR`;
    s.limits = {
      maxPerHospital: n(b.maxPerHospital),
      maxPerRequest: n(b.maxPerRequest),
      parLimit: n(b.parLimit),
    };
    audit(
      me,
      `Changed risk limits from ${fmt(before)} to ${fmt(s.limits)}: ${b.reason}`,
      'Risk limits',
    );
    return [200, risk(s)];
  });
  route('GET', '/admin/finance', 'finance', () => [200, finance(s)]);
  route('GET', '/admin/audit', 'audit', (_b, me, _p, q) => {
    const kind = q.get('kind');
    if (q.get('export')) audit(me, 'Exported audit log', kind ?? 'all', 'logged', 'access');
    return [200, s.audit.filter((a) => !kind || a.kind === kind)];
  });
  route('GET', '/admin/staff', 'settings', () => [200, s.staff]);
  route('PATCH', '/admin/staff/:id', 'settings', (b, me, p) => {
    const x = s.staff.find((y) => y.id === p.id);
    if (!x) return [404, { error: 'Not found' }];
    if (x.id === me.id) return [409, { error: 'You cannot change your own role or access.' }];
    if (b.role) x.role = b.role;
    if (b.status) x.status = b.status;
    audit(me, `Updated staff ${x.email}`, 'Staff');
    return [200, x];
  });
  route('GET', '/admin/notices', null, () => [200, s.notices]);
  route(
    'POST',
    '/admin/notices/read',
    null,
    () => (s.notices.forEach((n) => (n.unread = false)), [204, null]),
  );

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.toString());
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    await new Promise((r) => setTimeout(r, latency));
    advance(s);
    if (method === 'POST' && url.pathname === '/admin/auth/login') {
      const me = s.staff.find(
        (x) =>
          x.email.toLowerCase() ===
          String(body.email ?? '')
            .trim()
            .toLowerCase(),
      );
      if (!me || body.password !== mockAdminAccounts.password)
        return json(401, { error: 'Email or password is incorrect.' });
      if (me.status !== 'active') return json(403, { error: 'Your access is disabled.' });
      const c = id('ch');
      challenges.set(c, me.id);
      return json(200, {
        challengeId: c,
        method: 'authenticator',
        hint: 'Enter the 6-digit code from your authenticator app.',
      });
    }
    if (method === 'POST' && url.pathname === '/admin/auth/verify') {
      const staffId = challenges.get(body.challengeId);
      const me = s.staff.find((x) => x.id === staffId);
      if (!me) return json(401, { error: 'This sign-in expired. Start again.' });
      if (body.code !== mockAdminAccounts.code)
        return json(400, {
          error: 'That code is not right. Check your authenticator and try again.',
        });
      challenges.delete(body.challengeId);
      const t = `atok_${Math.random().toString(36).slice(2)}`;
      tokens.set(t, me.id);
      me.lastActiveAt = now();
      s.audit.unshift({
        id: id('au'),
        at: now(),
        kind: 'access',
        actor: me.name,
        action: 'Signed in with two-step verification',
        subject: 'Admin console',
        result: 'success',
      });
      save();
      return json(200, { accessToken: t, refreshToken: `r_${t}`, expiresIn: 1800, staff: me });
    }
    const header = new Headers(init?.headers).get('Authorization') ?? '';
    const me = s.staff.find((x) => x.id === tokens.get(header.replace('Bearer ', '')));
    if (!me) return json(401, { error: 'Your session has ended. Sign in again.' });
    for (const [m, re, area, h] of routes) {
      const match = m === method ? re.exec(url.pathname) : null;
      if (!match) continue;
      if (area && !adminCan(me.role, area))
        return json(403, { error: 'Your role does not have access to this.' });
      if (url.pathname === '/admin/auth/logout') tokens.delete(header.replace('Bearer ', ''));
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
