/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  ApiKey,
  ApiLog,
  Assessment,
  AssessmentReport,
  AssessmentStatus,
  AskAnswer,
  Billing,
  Institution,
  Invoice,
  LenderArea,
  LenderNotice,
  LenderStaff,
} from '@trustlayer/types';
import { lenderCan } from '@trustlayer/types';
import type { MockStorage } from './mock';

/** Demo sign-ins for the lender dashboard. Every account uses the same password. */
export const mockLenderAccounts = {
  password: 'TrustLayer1',
  administrator: 'sample.admin@sampleinstitution.example',
  credit_analyst: 'chidi.okeke@sampleinstitution.example',
  api_administrator: 'tunde.adeyemi@sampleinstitution.example',
};

const H = 3_600_000;
const D = 24 * H;
const at = (offset: number) => new Date(Date.now() + offset).toISOString();
const now = () => new Date().toISOString();
let seq = 500;
const id = (p: string) => `${p}_${++seq}`;
const pick = <T>(xs: T[], n: number) => xs[n % xs.length]!;

const purposes = ['Personal loan', 'Working capital', 'Salary advance', 'Asset finance'];
const people = [
  'Ifeoma Nwosu',
  'Kunle Ade',
  'Grace Eze',
  'Musa Bello',
  'Sade Johnson',
  'Obinna Okafor',
  'Halima Yusuf',
  'Femi Bakare',
];

type State = {
  institution: Institution;
  staff: LenderStaff[];
  assessments: Assessment[];
  reports: Record<string, AssessmentReport>;
  keys: ApiKey[];
  logs: ApiLog[];
  webhook: {
    url: string;
    status: 'healthy' | 'failing';
    lastError: string | null;
    failingSince: string | null;
    events: string[];
  };
  billing: Billing;
  notices: LenderNotice[];
  next: number;
};

function timeline(
  a: Pick<
    Assessment,
    'status' | 'requestedAt' | 'updatedAt' | 'channel' | 'borrower' | 'reference' | 'requestedBy'
  >,
): Assessment['timeline'] {
  const via = a.channel === 'email' ? 'email' : a.channel === 'both' ? 'SMS and email' : 'SMS';
  const t: Assessment['timeline'] = [
    {
      label: 'Request created',
      at: a.requestedAt,
      state: 'done',
      detail: `Assessment ${a.reference} created by ${a.requestedBy.name}.`,
    },
    {
      label: 'Consent requested',
      at: a.requestedAt,
      state: 'done',
      detail: `Secure link sent by ${via} to ${a.borrower.maskedPhone}.`,
    },
  ];
  const s = a.status;
  if (s === 'awaiting_consent')
    t.push({
      label: 'Waiting for the borrower',
      at: null,
      state: 'current',
      detail: 'The borrower has not responded yet.',
    });
  if (s === 'declined')
    t.push({
      label: 'Borrower declined',
      at: a.updatedAt,
      state: 'failed',
      detail: 'The borrower reviewed the request and chose not to share their data.',
    });
  if (s === 'expired')
    t.push({
      label: 'Request expired',
      at: a.updatedAt,
      state: 'failed',
      detail: 'The borrower did not respond within 7 days.',
    });
  if (s === 'closed')
    t.push({
      label: 'Request closed',
      at: a.updatedAt,
      state: 'failed',
      detail: 'You closed this request.',
    });
  if (['in_progress', 'completed'].includes(s)) {
    t.push({
      label: 'Consent granted',
      at: a.updatedAt,
      state: 'done',
      detail: 'The borrower chose what to share.',
    });
    t.push({
      label: 'Assessment',
      at: s === 'completed' ? a.updatedAt : null,
      state: s === 'completed' ? 'done' : 'current',
      detail:
        s === 'completed'
          ? 'Report ready to review.'
          : 'Reading consented data. Usually under 5 minutes.',
    });
  } else {
    t.push({
      label: 'Data access',
      at: null,
      state: 'none',
      detail:
        s === 'awaiting_consent'
          ? 'Nothing is accessed until the borrower approves.'
          : 'TrustLayer did not connect to any account for this request.',
    });
  }
  return t;
}

function makeAssessment(
  n: number,
  status: AssessmentStatus,
  ageH: number,
  by: LenderStaff,
  purpose = pick(purposes, n),
  name = pick(people, n),
): Assessment {
  const requestedAt = at(-ageH * H);
  const updatedAt = at(-Math.max(0, ageH - 2) * H);
  const base = {
    id: `as_${n}`,
    reference: `AS-0000-${String(n).padStart(4, '0')}`,
    borrower: {
      ref: `BR-${String(n).padStart(3, '0')}`,
      name,
      kind: (n % 5 === 0 ? 'business' : 'individual') as 'business' | 'individual',
      maskedPhone: `the number ending ${5600 + n * 13}`,
    },
    purpose,
    type: 'Credit and affordability',
    channel: 'sms' as const,
    status,
    requestedAt,
    updatedAt,
    requestedBy: { id: by.id, name: by.name },
    consent: ['in_progress', 'completed'].includes(status)
      ? { grantedAt: updatedAt, expiresAt: at(90 * D), revokedAt: null }
      : null,
    expiresAt: at(7 * D - ageH * H),
  };
  return { ...base, timeline: timeline(base) };
}

function makeReport(a: Assessment, proposed = 150_000): AssessmentReport {
  const n = Number(a.id.split('_')[1]);
  const income = 600_000 + (n % 7) * 45_000;
  const obligations = [
    { label: 'Rent', amount: 180_000, basis: 'verified_fact' as const },
    {
      label: 'Loan repayment · existing lender',
      amount: 60_000 + (n % 3) * 9_250,
      basis: 'verified_fact' as const,
    },
    { label: 'Utilities', amount: 25_000, basis: 'verified_fact' as const },
  ];
  const owed = obligations.reduce((s, o) => s + o.amount, 0);
  const disposable = income - owed;
  const strong = disposable > proposed * 2.5;
  return {
    assessmentId: a.id,
    reference: a.reference,
    borrowerRef: a.borrower.ref,
    reportDate: a.updatedAt,
    purpose: a.purpose,
    dataSources: ['Bank statements', 'identity', 'mobile money'],
    freshness: 'Updated 2 hours ago',
    outcome: {
      headline: `${strong ? 'Strong' : 'Moderate'} affordability headroom for ₦${(proposed * 6).toLocaleString('en-NG')} over 6 months`,
      summary:
        'Describes affordability for this specific request only. It is not a credit score and not a lending decision.',
      review: 'awaiting_human_review',
    },
    positive: [
      'Verified salary deposits in 6 of 6 months',
      'No missed payments on existing obligation',
      `Obligations are ${Math.round((owed / income) * 100)}% of average income`,
    ],
    risks: [
      { text: 'September income was 18% below average', severity: 'high' },
      { text: 'One late repayment in the last 12 months', severity: 'medium' },
    ],
    missing: ['Credit bureau data not connected', 'Business income not included'],
    confidence: n % 4 === 0 ? 'high' : 'medium',
    assessedAt: a.updatedAt,
    modelVersion: 'sample-v0.0',
    completeness: [
      { source: 'Identity', connected: true },
      { source: 'Bank statements', connected: true },
      { source: 'Mobile money', connected: true },
      { source: 'Credit bureau', connected: false },
      { source: 'Business records', connected: false },
    ],
    affordability: {
      disposableIncome: disposable,
      proposedRepayment: proposed,
      incomeStability: 70,
      stabilityNote: 'September income was 18% below average',
      obligationLoad: Math.round((owed / income) * 100),
    },
    obligations,
    evidence: [
      {
        title: 'Regular salary deposits',
        summary: '6 deposits of similar amount, 25th to 28th of each month',
        basis: 'verified_fact',
        details: [
          'Employer reference matches on all 6 deposits',
          `Average deposit ₦${income.toLocaleString('en-NG')}`,
          'Source: Bank statements (consented)',
        ],
      },
      {
        title: 'Recurring obligations identified',
        summary: 'Rent and one loan repayment, each of the last six months',
        basis: 'verified_fact',
        details: obligations.map(
          (o) => `${o.label}: ₦${o.amount.toLocaleString('en-NG')} per month`,
        ),
      },
      {
        title: 'Income and cash-flow insights',
        summary: '3 observations from the last six months',
        basis: 'ai_inference',
        details: [
          'Spending rises in December and falls in January',
          'Balance stays above ₦50,000 on 92% of days',
          'Mobile money is used mainly for transfers to family',
        ],
      },
      {
        title: 'Risk indicators and limitations',
        summary: '4 points to note, including data not connected',
        basis: null,
        details: [
          'September income was 18% below average',
          'One late repayment in the last 12 months',
          'Credit bureau data not connected',
          'Business income not included',
        ],
      },
    ],
    requests: [],
  };
}

function seed(): State {
  const staff: LenderStaff[] = [
    {
      id: 'ls_1',
      name: 'Sample Admin',
      email: mockLenderAccounts.administrator,
      role: 'administrator',
      status: 'active',
      lastActiveAt: now(),
    },
    {
      id: 'ls_2',
      name: 'Chidi Okeke',
      email: mockLenderAccounts.credit_analyst,
      role: 'credit_analyst',
      status: 'active',
      lastActiveAt: at(-2 * H),
    },
    {
      id: 'ls_3',
      name: 'Amina Bello',
      email: 'amina.bello@sampleinstitution.example',
      role: 'credit_analyst',
      status: 'active',
      lastActiveAt: at(-1 * D),
    },
    {
      id: 'ls_4',
      name: 'Tunde Adeyemi',
      email: mockLenderAccounts.api_administrator,
      role: 'api_administrator',
      status: 'active',
      lastActiveAt: at(-3 * D),
    },
    {
      id: 'ls_5',
      name: 'Ngozi Eze',
      email: 'ngozi.eze@sampleinstitution.example',
      role: 'credit_analyst',
      status: 'invited',
      lastActiveAt: null,
    },
  ];
  const [admin, chidi, amina] = [staff[0]!, staff[1]!, staff[2]!];
  const plan: Array<[AssessmentStatus, number, LenderStaff]> = [
    ['completed', 1, chidi],
    ['in_progress', 3, chidi],
    ['awaiting_consent', 5, chidi],
    ['declined', 26, admin],
    ['completed', 28, chidi],
    ['expired', 72, admin],
    ['completed', 96, amina],
    ['completed', 120, admin],
    ['awaiting_consent', 30, amina],
    ['completed', 150, amina],
    ['completed', 200, admin],
    ['declined', 220, amina],
    ['completed', 260, admin],
    ['completed', 300, chidi],
    ['expired', 340, amina],
    ['completed', 400, admin],
    ['completed', 460, amina],
    ['completed', 520, admin],
  ];
  const assessments = plan.map(([s, age, by], i) => makeAssessment(plan.length - i, s, age, by));
  const reports: Record<string, AssessmentReport> = {};
  assessments
    .filter((a) => a.status === 'completed')
    .forEach((a) => (reports[a.id] = makeReport(a)));
  const lines = (n: number): Invoice['lines'] => [
    { label: 'Plan B · monthly', quantity: 1, unit: 364_000, total: 364_000 },
    { label: 'Premium add-on reports', quantity: n, unit: 4_000, total: n * 4_000 },
  ];
  const invoice = (
    k: number,
    month: string,
    mOffset: number,
    extra: number,
    status: Invoice['status'] = 'paid',
  ): Invoice => {
    const l = lines(extra);
    const sub = l.reduce((s, x) => s + x.total, 0);
    return {
      id: `inv_${k}`,
      number: `INV-${String(k).padStart(4, '0')}`,
      period: month,
      issuedAt: at(-mOffset * 30 * D),
      dueAt: at(-mOffset * 30 * D + 14 * D),
      amount: Math.round(sub * 1.075),
      status,
      lines: l,
      vat: Math.round(sub * 0.075),
    };
  };
  return {
    institution: {
      id: 'inst_1',
      name: 'Sample Institution',
      registeredName: 'Sample Institution Ltd',
      licence: 'Licensed microfinance bank (sample)',
      registrationNumber: 'RC 7654321 (sample)',
      address: '22 Broad Street, Lagos Island, Lagos',
      contactEmail: 'operations@sampleinstitution.example',
      contactPhone: '+234 802 000 1111',
      verifiedAt: at(-60 * D),
      dataProtectionOfficer: 'Adaobi Nnaji',
    },
    staff,
    assessments,
    reports,
    keys: [
      {
        id: 'key_prod',
        env: 'production',
        masked: 'tl_live_••••••••••••••••a91f',
        createdAt: at(-95 * D),
        lastUsedAt: at(-2 * H),
        status: 'active',
      },
      {
        id: 'key_test',
        env: 'sandbox',
        masked: 'tl_test_••••••••••••••••7c2d',
        createdAt: at(-95 * D),
        lastUsedAt: at(-1 * D),
        status: 'active',
      },
    ],
    logs: [
      ['POST', '/v1/assessments', 201, 'Created', 388, 'production', -0.4],
      ['GET', '/v1/assessments/AS-0000-0018/report', 200, 'OK', 412, 'production', -0.5],
      ['GET', '/v1/assessments/AS-0000-0014', 200, 'OK', 301, 'production', -0.9],
      ['POST', '/v1/assessments', 422, 'Invalid', 96, 'sandbox', -1.6],
      ['GET', '/v1/assessments/AS-0000-0016', 409, 'No consent', 142, 'production', -2.1],
      ['POST', '/v1/webhooks/test', 200, 'OK', 210, 'production', -5],
      ['GET', '/v1/assessments', 200, 'OK', 280, 'sandbox', -9],
    ].map(([method, endpoint, status, text, ms, key, h], i) => ({
      id: `log_${i}`,
      at: at((h as number) * H),
      method: method as ApiLog['method'],
      endpoint: endpoint as string,
      status: status as number,
      statusText: text as string,
      latencyMs: ms as number,
      key: key as ApiLog['key'],
      requestId: `req_${(9000 + i * 37).toString(16)}`,
    })),
    webhook: {
      url: 'https://los.sampleinstitution.example/hooks/trustlayer',
      status: 'failing',
      lastError: 'HTTP 503 from your endpoint · 14 attempts',
      failingSince: at(-3 * H),
      events: ['assessment.consent_granted', 'assessment.completed', 'assessment.declined'],
    },
    billing: {
      plan: 'Plan B',
      renewsAt: '2026-12-01T00:00:00.000Z',
      used: 1284,
      allowance: 2000,
      additionalCharges: 48_000,
      additionalNote: 'Premium add-on · 12 reports',
      nextInvoice: 412_000,
      nextInvoiceDue: '2026-12-01T00:00:00.000Z',
      details: {
        institution: 'Sample Institution Ltd',
        email: 'finance@sampleinstitution.example',
        paymentMethod: 'Card ending 4417',
        currency: 'NGN',
      },
      usageCost: [
        { label: 'Base plan', amount: 364_000 },
        { label: 'Premium add-on', amount: 48_000 },
      ],
      paymentFailed: {
        invoiceId: 'inv_7',
        reason: 'Card ending 4417 was declined by the issuing bank.',
      },
      invoices: [
        invoice(7, 'Nov 2026', 0, 12, 'failed'),
        invoice(6, 'Oct 2026', 1, 8),
        invoice(5, 'Sep 2026', 2, 2),
        invoice(4, 'Aug 2026', 3, 0),
        invoice(3, 'Jul 2026', 4, 0),
        invoice(2, 'Jun 2026', 5, 0),
      ],
    },
    notices: [
      {
        id: 'ln_1',
        title: 'Webhook failing',
        body: 'Your endpoint returned 503 for 3 hours. Events are being retried.',
        createdAt: at(-1 * H),
        unread: true,
        href: '/lender/api',
      },
      {
        id: 'ln_2',
        title: 'Payment failed',
        body: 'INV-0007 could not be charged to card ending 4417.',
        createdAt: at(-5 * H),
        unread: true,
        href: '/lender/billing',
      },
      {
        id: 'ln_3',
        title: 'Report ready',
        body: 'AS-0000-0018 is ready to review.',
        createdAt: at(-1 * H),
        unread: false,
        href: '/lender/reports/as_18',
      },
    ],
    next: plan.length + 1,
  };
}

function advance(s: State) {
  for (const a of s.assessments) {
    const n = Number(a.id.split('_')[1]);
    if (n <= 18) continue; // seeded rows stay as they are
    const age = Date.now() - Date.parse(a.updatedAt);
    const set = (status: AssessmentStatus) => {
      Object.assign(a, { status, updatedAt: now() });
      if (status === 'in_progress')
        a.consent = { grantedAt: now(), expiresAt: at(90 * D), revokedAt: null };
      a.timeline = timeline(a);
    };
    if (a.status === 'awaiting_consent' && age > 8000) {
      if (a.borrower.maskedPhone.endsWith('0')) {
        set('declined');
        s.notices.unshift({
          id: id('ln'),
          title: 'Consent declined',
          body: `${a.borrower.ref} declined ${a.reference}.`,
          createdAt: now(),
          unread: true,
          href: `/lender/assessments/${a.id}`,
        });
      } else set('in_progress');
    } else if (a.status === 'in_progress' && age > 6000) {
      set('completed');
      s.reports[a.id] = makeReport(a, (a as any).proposed ?? 150_000);
      s.notices.unshift({
        id: id('ln'),
        title: 'Report ready',
        body: `${a.reference} is ready to review.`,
        createdAt: now(),
        unread: true,
        href: `/lender/reports/${a.id}`,
      });
    }
  }
}

function dashboard(s: State) {
  const A = s.assessments;
  const count = (st: AssessmentStatus) => A.filter((a) => a.status === st).length;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const done = A.filter((a) => a.status === 'completed');
  return {
    total: A.length,
    completed: done.length,
    awaitingConsent: count('awaiting_consent'),
    avgMinutes: 192,
    trend: { total: 8.2, completed: 5.1, awaitingDelta: -3 },
    sparks: {
      total: [3, 4, 4, 5, 5, 6, 7, 7, 8],
      completed: [2, 3, 3, 4, 4, 5, 5, 6, 7],
      awaiting: [6, 5, 6, 4, 4, 3, 3, 2, 2],
      time: [5, 4, 5, 3, 4, 3, 4, 3, 3],
    },
    monthly: months.map((m, i) => ({
      month: m,
      completed: Math.round(55 + i * 4.5 + Math.sin(i) * 8),
    })),
    breakdown: (
      ['completed', 'in_progress', 'awaiting_consent', 'declined', 'expired'] as AssessmentStatus[]
    ).map((st) => ({ status: st, count: count(st) })),
  };
}

const answers: Array<[RegExp, string]> = [
  [
    /approve|decision|lend|should i/i,
    'TrustLayer does not approve or reject credit. The report gives evidence and an explanation; the lending decision stays with your institution.',
  ],
  [
    /confidence/i,
    'Assessment confidence reflects data quality and coverage, such as how many sources were connected and how recent they are. It is not the probability that a borrower will repay.',
  ],
  [
    /consent|declin/i,
    'Nothing is accessed until the borrower approves. If they decline, no data is retrieved or stored and there is no report. You can request again; they see your purpose again and can choose differently.',
  ],
  [
    /webhook|503|fail/i,
    'Your webhook endpoint is returning HTTP 503. TrustLayer retries with backoff for 24 hours. Fix the endpoint, then use "Send test event" on API management to confirm.',
  ],
  [
    /income|stabil|september/i,
    'Income stability is 70% because September income was 18% below the six-month average. Salary deposits were present in all 6 months.',
  ],
];

export function createLenderMockFetch(
  opts: { latencyMs?: number; storage?: MockStorage } = {},
): typeof fetch {
  const latency = opts.latencyMs ?? 350;
  let s: State;
  const tokens = new Map<string, string>();
  try {
    const d = JSON.parse(opts.storage?.load() ?? '');
    s = d.s;
    d.tokens.forEach(([k, v]: [string, string]) => tokens.set(k, v));
  } catch {
    s = seed();
  }
  const save = () => opts.storage?.save(JSON.stringify({ s, tokens: [...tokens] }));
  type Me = LenderStaff;
  type Handler = (
    b: any,
    me: Me,
    p: Record<string, string>,
    q: URLSearchParams,
  ) => [number, unknown];
  const routes: Array<[string, RegExp, LenderArea | null, Handler]> = [];
  const route = (m: string, path: string, area: LenderArea | null, h: Handler) =>
    routes.push([m, new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), area, h]);
  /** Analysts see the assessments they requested; administrators see all. */
  const visible = (me: Me) =>
    s.assessments.filter((a) => me.role === 'administrator' || a.requestedBy.id === me.id);
  const find = (me: Me, aid: string) => visible(me).find((a) => a.id === aid);
  const secret = (env: 'production' | 'sandbox') =>
    `tl_${env === 'production' ? 'live' : 'test'}_${Array.from({ length: 28 }, () => 'abcdef0123456789'[Math.floor(Math.random() * 16)]).join('')}`;

  route('GET', '/lender/me', null, (_b, me) => [
    200,
    { staff: me, institution: { id: s.institution.id, name: s.institution.name } },
  ]);
  route('POST', '/lender/auth/logout', null, () => [204, null]);
  route('GET', '/lender/dashboard', 'dashboard', () => [200, dashboard(s)]);
  route('GET', '/lender/assessments', 'assessments', (_b, me) => [
    200,
    [...visible(me)].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
  ]);
  route('GET', '/lender/assessments/:id', 'assessments', (_b, me, p) => {
    const a = find(me, p.id!);
    return a ? [200, a] : [404, { error: 'Assessment not found' }];
  });
  route('POST', '/lender/assessments', 'assessments', (b, me) => {
    if (!b.borrowerName?.trim() || (b.phone ?? '').replace(/\D/g, '').length < 10)
      return [400, { error: 'Enter the borrower name and a valid phone number.' }];
    if (!b.purpose) return [400, { error: 'Choose the purpose of the assessment.' }];
    const n = s.next++;
    const digits = String(b.phone).replace(/\D/g, '');
    const a = makeAssessment(n, 'awaiting_consent', 0, me, b.purpose, b.borrowerName.trim());
    a.borrower.ref = b.borrowerRef?.trim() || a.borrower.ref;
    a.borrower.maskedPhone = `the number ending ${digits.slice(-4)}`;
    a.channel = b.channel ?? 'sms';
    a.type = b.type || a.type;
    (a as any).proposed = Number(b.proposedRepayment) || 150_000;
    a.timeline = timeline(a);
    s.assessments.unshift(a);
    s.billing.used += 1;
    return [201, a];
  });
  route('POST', '/lender/assessments/:id/resend', 'assessments', (_b, me, p) => {
    const a = find(me, p.id!);
    if (!a || a.status !== 'awaiting_consent')
      return [409, { error: 'There is no pending consent request to resend.' }];
    return [200, { message: `Consent link sent again to ${a.borrower.maskedPhone}.` }];
  });
  route('POST', '/lender/assessments/:id/request-again', 'assessments', (_b, me, p) => {
    const old = find(me, p.id!);
    if (!old || !['declined', 'expired', 'closed'].includes(old.status))
      return [409, { error: 'Only declined, expired or closed requests can be requested again.' }];
    const n = s.next++;
    const a = makeAssessment(n, 'awaiting_consent', 0, me, old.purpose, old.borrower.name);
    a.borrower = { ...old.borrower };
    a.channel = old.channel;
    a.timeline = timeline(a);
    s.assessments.unshift(a);
    s.billing.used += 1;
    return [201, a];
  });
  route('POST', '/lender/assessments/:id/close', 'assessments', (_b, me, p) => {
    const a = find(me, p.id!);
    if (!a || !['awaiting_consent', 'declined', 'expired'].includes(a.status))
      return [409, { error: 'This request can no longer be closed.' }];
    Object.assign(a, { status: 'closed', updatedAt: now() });
    a.timeline = timeline(a);
    return [200, a];
  });
  route('GET', '/lender/assessments/:id/report', 'reports', (_b, me, p) => {
    const a = find(me, p.id!);
    const r = a && s.reports[a.id];
    if (!a) return [404, { error: 'Assessment not found' }];
    if (!r)
      return [
        409,
        {
          error:
            a.status === 'declined'
              ? 'The borrower declined consent. There is no report.'
              : 'The report is not ready yet.',
        },
      ];
    if (a.consent?.revokedAt)
      return [
        410,
        { error: 'You stopped using this borrower’s data. The report is no longer available.' },
      ];
    return [200, r];
  });
  route('POST', '/lender/assessments/:id/report/requests', 'reports', (b, me, p) => {
    const r = find(me, p.id!) && s.reports[p.id!];
    if (!r) return [404, { error: 'Report not found' }];
    if (!['correction', 'human_review'].includes(b.kind) || !(b.note?.trim().length >= 10))
      return [400, { error: 'Describe what needs checking.' }];
    if (r.requests.some((x) => x.kind === b.kind && x.status === 'open'))
      return [409, { error: 'You already have an open request of this kind.' }];
    r.requests.push({ kind: b.kind, note: b.note.trim(), status: 'open', at: now() });
    return [200, r];
  });
  route('POST', '/lender/assessments/:id/consent/revoke', 'reports', (_b, me, p) => {
    const a = find(me, p.id!);
    if (!a?.consent || a.consent.revokedAt)
      return [409, { error: 'There is no active consent to stop using.' }];
    a.consent.revokedAt = now();
    return [200, a];
  });
  route('GET', '/lender/api', 'api', () => [
    200,
    {
      keys: s.keys,
      requests: 48_210,
      requestsTrend: 12,
      errorRate: 0.4,
      latencyMs: 420,
      webhookDeliveries: 1036,
      webhookRate: s.webhook.status === 'healthy' ? 99.8 : 96.1,
      sparks: {
        requests: [3, 4, 3, 5, 5, 6, 6, 7, 8],
        errors: [2, 1, 2, 3, 1, 2, 1, 2, 2],
        latency: [4, 5, 3, 5, 4, 4, 5, 3, 4],
        webhooks: [5, 5, 4, 6, 5, 5, 6, 3, 4],
      },
      webhook: s.webhook,
      recent: s.logs.slice(0, 5),
    },
  ]);
  route('GET', '/lender/api/logs', 'api', (_b, _me, _p, q) => {
    const st = q.get('status');
    return [200, s.logs.filter((l) => !st || (st === 'errors' ? l.status >= 400 : l.status < 400))];
  });
  route('POST', '/lender/api/keys/:env', 'api', (_b, _me, p) => {
    const env = p.env as 'production' | 'sandbox';
    if (!['production', 'sandbox'].includes(env)) return [400, { error: 'Unknown environment' }];
    const full = secret(env);
    const k = s.keys.find((x) => x.env === env)!;
    Object.assign(k, {
      masked: `${full.slice(0, 8)}••••••••••••••••${full.slice(-4)}`,
      createdAt: now(),
      lastUsedAt: null,
      status: 'active',
    });
    return [200, { key: k, secret: full }];
  });
  route('PUT', '/lender/api/webhook', 'api', (b) => {
    if (!/^https:\/\/\S+$/.test(b.url ?? '')) return [400, { error: 'Use an https:// URL.' }];
    Object.assign(s.webhook, {
      url: b.url,
      status: 'healthy',
      lastError: null,
      failingSince: null,
    });
    return [200, s.webhook];
  });
  route('POST', '/lender/api/webhook/test', 'api', () => {
    const ok =
      !s.webhook.url.includes('sampleinstitution.example') || s.webhook.status === 'healthy';
    s.logs.unshift({
      id: id('log'),
      at: now(),
      method: 'POST',
      endpoint: '/v1/webhooks/test',
      status: ok ? 200 : 503,
      statusText: ok ? 'OK' : 'Unavailable',
      latencyMs: 230,
      key: 'production',
      requestId: id('req'),
    });
    if (ok) Object.assign(s.webhook, { status: 'healthy', lastError: null, failingSince: null });
    return ok
      ? [200, { message: 'Test event delivered. Your endpoint responded 200.' }]
      : [502, { error: 'Your endpoint responded 503. Check it is reachable and returns 2xx.' }];
  });
  route('GET', '/lender/billing', 'billing', () => [200, s.billing]);
  route('POST', '/lender/billing/invoices/:id/pay', 'billing', (_b, _me, p) => {
    const inv = s.billing.invoices.find((i) => i.id === p.id);
    if (!inv || inv.status === 'paid') return [409, { error: 'This invoice is already paid.' }];
    inv.status = 'paid';
    if (s.billing.paymentFailed?.invoiceId === inv.id) s.billing.paymentFailed = null;
    return [200, s.billing];
  });
  route('PUT', '/lender/billing/details', 'billing', (b) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email ?? ''))
      return [400, { error: 'Enter a valid billing email.' }];
    s.billing.details.email = b.email;
    if (b.cardLast4)
      s.billing.details.paymentMethod = `Card ending ${String(b.cardLast4).slice(-4)}`;
    return [200, s.billing];
  });
  route('GET', '/lender/team', 'team', () => [200, s.staff]);
  route('POST', '/lender/team', 'team', (b) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email ?? ''))
      return [400, { error: 'Enter a valid work email.' }];
    if (s.staff.some((x) => x.email === b.email))
      return [409, { error: 'This person is already a member.' }];
    if (!b.role) return [400, { error: 'Choose a role.' }];
    const x: LenderStaff = {
      id: id('ls'),
      name: b.name?.trim() || b.email.split('@')[0],
      email: b.email,
      role: b.role,
      status: 'invited',
      lastActiveAt: null,
    };
    s.staff.push(x);
    return [201, x];
  });
  route('PATCH', '/lender/team/:id', 'team', (b, me, p) => {
    const x = s.staff.find((y) => y.id === p.id);
    if (!x) return [404, { error: 'Not found' }];
    if (x.id === me.id) return [409, { error: 'You cannot change your own role or access.' }];
    if (b.role) x.role = b.role;
    if (b.status) x.status = b.status;
    return [200, x];
  });
  route('POST', '/lender/team/:id/resend', 'team', (_b, _me, p) => {
    const x = s.staff.find((y) => y.id === p.id);
    return x?.status === 'invited'
      ? [200, { message: `Invite resent to ${x.email}.` }]
      : [409, { error: 'Only pending invites can be resent.' }];
  });
  route('GET', '/lender/institution', 'settings', () => [200, s.institution]);
  route('PATCH', '/lender/institution', 'settings', (b) => {
    for (const k of ['contactEmail', 'contactPhone', 'dataProtectionOfficer'] as const)
      if (typeof b[k] === 'string' && b[k].trim()) s.institution[k] = b[k].trim();
    return [200, s.institution];
  });
  route('GET', '/lender/notices', null, () => [200, s.notices]);
  route(
    'POST',
    '/lender/notices/read',
    null,
    () => (s.notices.forEach((n) => (n.unread = false)), [204, null]),
  );
  route('POST', '/lender/ask', null, (b): [number, AskAnswer] => {
    const hit = answers.find(([re]) => re.test(b.question ?? ''));
    return [
      200,
      hit
        ? {
            kind: 'answer',
            text: hit[1],
            sources: b.reference
              ? [`Report ${b.reference}`, 'Consented data']
              : ['TrustLayer documentation'],
            followUps: ['What does assessment confidence mean?'],
          }
        : {
            kind: 'handoff',
            text: 'I can explain assessments, reports, consent and the API. For account or contract questions, contact lenders@trustlayer.example.',
            sources: [],
            followUps: ['Why is income stability 70%?'],
          },
    ];
  });

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.toString());
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    await new Promise((r) => setTimeout(r, latency));
    advance(s);
    if (method === 'POST' && url.pathname === '/lender/auth/login') {
      const me = s.staff.find(
        (x) =>
          x.email.toLowerCase() ===
          String(body.email ?? '')
            .trim()
            .toLowerCase(),
      );
      if (!me || body.password !== mockLenderAccounts.password)
        return json(401, { error: 'Email or password is incorrect.' });
      if (me.status !== 'active')
        return json(403, {
          error: 'Your access is not active. Contact your institutional administrator.',
        });
      const t = `ltok_${Math.random().toString(36).slice(2)}`;
      tokens.set(t, me.id);
      me.lastActiveAt = now();
      save();
      return json(200, {
        accessToken: t,
        refreshToken: `r_${t}`,
        expiresIn: 3600,
        staff: me,
        institution: { id: s.institution.id, name: s.institution.name },
      });
    }
    const header = new Headers(init?.headers).get('Authorization') ?? '';
    const me = s.staff.find((x) => x.id === tokens.get(header.replace('Bearer ', '')));
    if (!me) return json(401, { error: 'Your session has timed out. Sign in again.' });
    for (const [m, re, area, h] of routes) {
      const match = m === method ? re.exec(url.pathname) : null;
      if (!match) continue;
      if (area && !lenderCan(me.role, area))
        return json(403, { error: 'Your role does not have access to this.' });
      if (url.pathname === '/lender/auth/logout') tokens.delete(header.replace('Bearer ', ''));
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
