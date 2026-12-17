/**
 * Credit-space part of the mock API. Demo numbers match the Figma designs.
 * Test values: provider "Sample Bank C" fails to connect; a file named with "blurry"
 * cannot be read; uploading a name you already added is flagged as a duplicate.
 */
import type {
  Alert,
  Analysis,
  AskAnswer,
  AnswerKind,
  DataSource,
  Device,
  Document,
  FinancialProfile,
  FinancialProfiles,
  ManualRecord,
  Period,
  Provider,
  Review,
  ReviewTransaction,
  Summary,
  VerifyItem,
} from '@trustlayer/types';
import { MAX_LINKED_BANKS } from '@trustlayer/types';

export type CreditState = {
  sources: DataSource[];
  documents: Document[];
  analyses: Analysis[];
  reviews: Review[];
  alerts: Alert[];
  devices: Device[];
  profiles: FinancialProfiles;
  toReview: ReviewTransaction[];
  records: ManualRecord[];
};

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const H = 3600_000;
const D = 24 * H;
let seq = 1000;
const id = (p: string) => `${p}_${++seq}`;

const emptySources = (): DataSource[] => [
  {
    id: 'src_bank',
    kind: 'bank',
    title: 'Bank statements',
    provider: null,
    status: 'not_connected',
    detail: 'Not connected',
    refreshedAt: null,
    transactions: 0,
    period: null,
  },
  {
    id: 'src_momo',
    kind: 'mobile_money',
    title: 'Mobile money',
    provider: null,
    status: 'not_connected',
    detail: 'Not connected',
    refreshedAt: null,
    transactions: 0,
    period: null,
  },
  {
    id: 'src_bureau',
    kind: 'credit_bureau',
    title: 'Credit bureau data',
    provider: null,
    status: 'not_connected',
    detail: 'Not connected',
    refreshedAt: null,
    transactions: 0,
    period: null,
  },
];

export const providers: Provider[] = [
  { id: 'prv_a', name: 'Sample Bank A', kind: 'bank' },
  { id: 'prv_b', name: 'Sample Bank B', kind: 'bank' },
  { id: 'prv_c', name: 'Sample Bank C', kind: 'bank' },
  { id: 'prv_m', name: 'Sample Mobile Money', kind: 'mobile_money' },
];

export function newCreditState(): CreditState {
  return {
    sources: emptySources(),
    documents: [],
    analyses: [],
    reviews: [],
    alerts: [],
    profiles: { kinds: ['personal'], businessName: null },
    toReview: [],
    records: [],
    devices: [
      {
        id: 'dev_this',
        label: 'This phone',
        platform: 'ios',
        lastSeen: ago(0),
        current: true,
        location: 'Lagos, NG',
      },
    ],
  };
}

function demoDocs(): Document[] {
  const names = [
    'INV-0036.pdf',
    'INV-0037.pdf',
    'INV-0038.pdf',
    'INV-0039.pdf',
    'INV-0040.pdf',
    'INV-0041.pdf',
  ];
  return [
    ...names.map((name, i) => ({
      id: id('doc'),
      name,
      type: 'invoice' as const,
      sizeKb: 180 + i * 9,
      status: 'added' as const,
      duplicateOf: null,
      fields: [
        { key: 'counterparty' as const, label: 'Client', value: 'Sample Client', confident: true },
        { key: 'amount' as const, label: 'Amount', value: '₦340,000', confident: true },
        { key: 'date' as const, label: 'Date', value: `${18 - i} Nov 2026`, confident: true },
        { key: 'category' as const, label: 'Category', value: 'Client income', confident: true },
      ],
      addedAt: ago((i + 2) * D),
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      id: id('doc'),
      name: `Receipt-${i + 1}.jpg`,
      type: 'receipt' as const,
      sizeKb: 900,
      status: 'added' as const,
      duplicateOf: null,
      fields: [
        {
          key: 'counterparty' as const,
          label: 'Vendor',
          value: 'Sample Filling Station',
          confident: true,
        },
        { key: 'amount' as const, label: 'Amount', value: '₦18,500', confident: true },
        { key: 'date' as const, label: 'Date', value: `${10 + i} Nov 2026`, confident: true },
        { key: 'category' as const, label: 'Category', value: 'Transport', confident: true },
      ],
      addedAt: ago((i + 3) * D),
    })),
  ];
}

export function demoCreditState(): CreditState {
  const s = newCreditState();
  s.sources = [
    {
      id: 'src_bank',
      kind: 'bank',
      title: 'Bank statements',
      provider: 'Sample Bank A',
      status: 'fresh',
      detail: 'Refreshed 2 hours ago',
      refreshedAt: ago(2 * H),
      transactions: 248,
      period: 'Jun to Nov 2026',
    },
    {
      id: 'src_momo',
      kind: 'mobile_money',
      title: 'Mobile money',
      provider: 'Sample Mobile Money',
      status: 'reconnect',
      detail: 'Reconnect needed',
      refreshedAt: ago(3 * D),
      transactions: 96,
      period: 'Jun to Aug 2026',
    },
    {
      id: 'src_bureau',
      kind: 'credit_bureau',
      title: 'Credit bureau data',
      provider: null,
      status: 'not_connected',
      detail: 'Not connected',
      refreshedAt: null,
      transactions: 0,
      period: null,
    },
  ];
  s.documents = demoDocs();
  s.profiles = { kinds: ['personal', 'business'], businessName: 'Ada’s Kitchen' };
  s.toReview = demoReview();
  s.records = demoRecords();
  s.analyses = [
    buildAnalysis(s, ago(18 * D), true),
    buildAnalysis(s, ago(18 * D), true, 'business'),
  ];
  s.alerts = [
    {
      id: id('al'),
      category: 'account',
      kind: 'analysis',
      title: 'Analysis completed',
      body: 'Your result is ready to view.',
      createdAt: ago(2 * H),
      unread: true,
      actionNeeded: false,
    },
    {
      id: id('al'),
      category: 'account',
      kind: 'connection',
      title: 'Data connection issue',
      body: 'Mobile money needs reconnecting.',
      createdAt: ago(5 * H),
      unread: true,
      actionNeeded: false,
    },
    {
      id: id('al'),
      category: 'security',
      kind: 'new_device',
      title: 'New sign-in from a new device',
      body: 'Was this you? A device signed in to your account today at 08:12.',
      createdAt: ago(1.5 * H),
      unread: true,
      actionNeeded: true,
    },
    {
      id: id('al'),
      category: 'account',
      kind: 'consent',
      title: 'Consent updated',
      body: 'Bank transactions allowed.',
      createdAt: ago(1 * D),
      unread: false,
      actionNeeded: false,
    },
    {
      id: id('al'),
      category: 'security',
      kind: 'sign_in',
      title: 'New sign-in',
      body: 'Sample phone.',
      createdAt: ago(2 * D),
      unread: false,
      actionNeeded: false,
    },
  ];
  s.devices.push(
    {
      id: id('dev'),
      label: 'Sample phone',
      platform: 'android',
      lastSeen: ago(1.5 * H),
      current: false,
      location: 'Abuja, NG',
    },
    {
      id: id('dev'),
      label: 'Chrome on Windows',
      platform: 'web',
      lastSeen: ago(6 * D),
      current: false,
      location: 'Lagos, NG',
    },
  );
  return s;
}

const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];

function buildAnalysis(
  s: CreditState,
  createdAt: string,
  completed: boolean,
  profile: FinancialProfile = 'personal',
): Analysis {
  const connected = s.sources.filter((x) => x.status !== 'not_connected');
  const docs = s.documents.filter((d) => d.status === 'added').length;
  const thin = connected.length === 0 || (connected.length === 1 && docs < 3);
  const accounts = connected.length;
  const base: Analysis = {
    id: id('an'),
    profile,
    quality: quality(s, profile),
    strengths: ['Pay arrives every month', 'Saved money in 5 of 6 months'],
    risksSummary: ['Loan repayments take 43% of income', 'Balance fell below ₦50,000 twice'],
    toVerify: toVerify(s, profile),
    confidenceLabel: thin ? 'Low' : 'Medium',
    createdAt,
    status: completed ? 'completed' : 'in_progress',
    outcome: thin ? 'insufficient' : 'steady',
    headline: thin ? 'Insufficient information' : 'Steady profile',
    summary: thin
      ? 'We cannot describe your profile with useful confidence yet. More data will help.'
      : 'Income arrives regularly and monthly commitments are manageable.',
    confidence: thin ? 'low' : 'medium',
    sourcesLabel: `${accounts} ${accounts === 1 ? 'account' : 'accounts'} · ${docs} documents`,
    modelVersion: 'tl-intel 0.1 (illustrative)',
    income: {
      total: 1_240_000,
      trend: '+3% compared with October',
      label: 'Steady',
      months: months.map((label, i) => ({
        label,
        amount: [1_150_000, 1_210_000, 1_180_000, 1_260_000, 1_205_000, 1_240_000][i]!,
      })),
      sources: [
        { label: 'Salary', detail: 'Bank · arrives about the 25th', amount: 720_000, share: 0.58 },
        { label: 'Client invoices', detail: '5 uploaded invoices', amount: 340_000, share: 0.27 },
        { label: 'Transfers received', detail: 'Mobile money', amount: 120_000, share: 0.1 },
        { label: 'Other', detail: 'Small or one-off', amount: 60_000, share: 0.05 },
      ],
    },
    spending: {
      total: 1_010_000,
      label: 'Stable',
      detail: '6 categories · 84% recurring',
      categories: [
        { label: 'Housing', detail: 'Rent', amount: 300_000, share: 0.3 },
        { label: 'Food', detail: 'Groceries and eating out', amount: 210_000, share: 0.21 },
        { label: 'Loan repayment', detail: 'Mobile money lender', amount: 140_000, share: 0.14 },
        { label: 'Transport', detail: 'Fuel and rides', amount: 120_000, share: 0.12 },
        { label: 'Utilities', detail: 'Power, water, internet', amount: 90_000, share: 0.09 },
        { label: 'Other', detail: 'Everything else', amount: 150_000, share: 0.14 },
      ],
      note: {
        title: 'What the AI sees',
        body: 'Housing and loan repayment are fixed and repeat every month. Food and transport vary.',
        basis: 'ai_inference',
      },
    },
    cashflow: {
      net: 230_000,
      label: 'Positive',
      months: months.map((label, i) => ({
        label,
        moneyIn: [1_150_000, 1_210_000, 1_180_000, 1_260_000, 1_205_000, 1_240_000][i]!,
        moneyOut: [1_020_000, 1_100_000, 1_090_000, 1_050_000, 985_000, 1_010_000][i]!,
      })),
      note: {
        title: 'What the AI sees',
        body: 'You spent less than you earned in all 6 months, with a steady margin of about 17%.',
        basis: 'ai_inference',
      },
    },
    obligations: {
      monthly: 530_000,
      shareOfIncome: 0.43,
      label: '43% of income',
      items: [
        { label: 'Rent', detail: 'Bank · every month', amount: 300_000, share: 0.24 },
        {
          label: 'Loan repayment',
          detail: 'Mobile money lender · every month',
          amount: 140_000,
          share: 0.11,
        },
        { label: 'Utilities', detail: 'Bank · every month', amount: 90_000, share: 0.07 },
      ],
      note: {
        title: 'What the AI sees',
        body: 'These payments repeat on the same dates. They are not counted as spending you can reduce.',
        basis: 'ai_inference',
      },
    },
    consistency: {
      monthsWithIncome: 6,
      of: 6,
      label: 'High',
      variation: 'Typical variation about ±6%',
      sources: [
        { label: 'Salary', detail: 'Around the 25th every month', pattern: 'Regular' },
        { label: 'Client invoices', detail: 'Irregular · 5 in 6 months', pattern: 'Variable' },
      ],
      note: {
        title: 'What the AI sees',
        body: 'One source is regular and one varies, so the overall pattern is steady.',
        basis: 'ai_inference',
      },
    },
    unusual: {
      checked: 412,
      items: [
        {
          id: id('un'),
          title: 'Large transfer out',
          amount: -250_000,
          detail: '3 Oct · Bank · larger than your usual spending',
          status: 'review',
        },
      ],
    },
    factors: {
      positive: [
        {
          title: 'Steady monthly income',
          body: 'Deposits arrive in most months over the last 6 months.',
          basis: 'ai_inference',
        },
        {
          title: 'Regular saving pattern',
          body: 'Money is set aside in most months.',
          basis: 'ai_inference',
        },
        {
          title: 'Low use of overdraft',
          body: 'Balances rarely go below zero.',
          basis: 'ai_inference',
        },
      ],
      risks: [
        {
          title: 'Obligations are 43% of income',
          body: 'Rent and a loan repayment take a large share each month.',
          basis: 'verified_fact',
        },
        {
          title: 'One large transfer out',
          body: '₦250,000 on 3 Oct is larger than usual.',
          basis: 'verified_fact',
        },
      ],
      missing: [
        {
          title: 'Credit bureau data',
          body: 'Existing loans elsewhere are not included.',
          basis: 'verified_fact',
        },
        {
          title: 'Mobile money is older',
          body: 'The last refresh was 3 days ago.',
          basis: 'verified_fact',
        },
      ],
    },
    evidence: connected.map((x) => ({
      sourceId: x.id,
      title: x.title,
      period: x.period ?? 'Last 6 months',
      status: x.status,
      transactions: x.transactions,
      updated: x.detail,
    })),
  };
  return profile === 'business' ? businessAnalysis(base) : base;
}

/** The business profile reads the same engine with the business's own money. */
function businessAnalysis(a: Analysis): Analysis {
  const sales = [1_420_000, 1_380_000, 1_510_000, 1_580_000, 1_720_000, 1_860_000];
  const costs = [1_210_000, 1_190_000, 1_260_000, 1_300_000, 1_390_000, 1_450_000];
  return {
    ...a,
    outcome: 'mixed',
    headline: 'Growing business',
    summary: 'Sales are rising, but much of it is cash and harder to verify.',
    confidence: 'low',
    confidenceLabel: 'Low to medium',
    strengths: ['Sales grew 18% in 3 months', 'Suppliers paid on time'],
    risksSummary: ['Much income is cash deposits', 'Sales drop sharply in January'],
    income: {
      total: 1_860_000,
      trend: '+18% in 3 months',
      label: 'Growing',
      months: months.map((label, i) => ({ label, amount: sales[i]! })),
      sources: [
        { label: 'POS sales', detail: 'Moniepoint · daily', amount: 1_010_000, share: 0.54 },
        { label: 'Cash deposits', detail: 'Paid in at the bank', amount: 640_000, share: 0.34 },
        { label: 'Customer transfers', detail: 'Bank', amount: 210_000, share: 0.12 },
      ],
    },
    spending: {
      ...a.spending,
      total: 1_450_000,
      detail: '5 categories · 71% recurring',
      categories: [
        { label: 'Suppliers', detail: 'Food stock', amount: 820_000, share: 0.57 },
        { label: 'Staff', detail: '2 helpers', amount: 240_000, share: 0.17 },
        { label: 'Stall rent', detail: 'Every month', amount: 150_000, share: 0.1 },
        { label: 'Gas and fuel', detail: 'Cooking gas', amount: 140_000, share: 0.1 },
        { label: 'Other', detail: 'Everything else', amount: 100_000, share: 0.06 },
      ],
    },
    cashflow: {
      ...a.cashflow,
      net: 410_000,
      months: months.map((label, i) => ({ label, moneyIn: sales[i]!, moneyOut: costs[i]! })),
    },
  };
}

const money = (n: number) =>
  `₦${Math.abs(n) >= 1_000_000 ? `${(Math.abs(n) / 1_000_000).toFixed(1).replace(/\.0$/, '')}m` : Math.abs(n).toLocaleString('en-NG')}`;

/** Share of the assessed money that is verified, likely or unknown, from what is left to review. */
function quality(s: CreditState, profile: FinancialProfile) {
  const items = (s.toReview ?? []).filter((x) => x.profile === profile);
  const likely =
    items.filter((x) => x.status === 'likely').length * (profile === 'business' ? 12 : 7);
  const unknown =
    items.filter((x) => x.status === 'unknown').length * (profile === 'business' ? 5 : 4);
  return { verified: 100 - likely - unknown, likely, unknown };
}

function toVerify(s: CreditState, profile: FinancialProfile): VerifyItem[] {
  const items = (s.toReview ?? []).filter((x) => x.profile === profile);
  const unknown = items.filter((x) => x.status === 'unknown');
  const out: VerifyItem[] = [];
  if (unknown.length)
    out.push({
      id: 'vf_unknown',
      group: 'verify',
      title: `${money(unknown.reduce((t, x) => t + x.amount, 0))} we cannot explain`,
      body: `${unknown.length} ${unknown.length === 1 ? 'payment' : 'payments'}. Until you tell us what they were, they are left out of income.`,
      status: 'unknown',
      confidence: null,
      action: 'answer',
      actionLabel: `Answer ${unknown.length} ${unknown.length === 1 ? 'question' : 'questions'}`,
      transactionId: null,
    });
  for (const x of items.filter((i) => i.status === 'likely'))
    out.push({
      id: `vf_${x.id}`,
      group: 'verify',
      title: `${x.counterparty} · ${money(x.amount)}`,
      body: `We think this is ${x.guess!.label.toLowerCase()}. Confirm it so it counts correctly.`,
      status: 'likely',
      confidence: x.guess!.confidence,
      action: 'confirm',
      actionLabel: 'Confirm',
      transactionId: x.id,
    });
  out.push(
    {
      id: 'vf_history',
      group: 'missing',
      title: 'No statements before June',
      body: 'Six more months of history would make your income pattern clearer.',
      status: 'missing',
      confidence: null,
      action: 'upload',
      actionLabel: 'Add older statements',
      transactionId: null,
    },
    {
      id: 'vf_commitments',
      group: 'missing',
      title: 'No rent or loan records',
      body: 'If you pay rent or a loan, add it so your commitments are complete.',
      status: 'missing',
      confidence: null,
      action: 'record',
      actionLabel: 'Add a record',
      transactionId: null,
    },
  );
  return out;
}

const tx = (
  t: Omit<ReviewTransaction, 'answer' | 'effect' | 'canSee' | 'cannotTell'> &
    Partial<Pick<ReviewTransaction, 'canSee' | 'cannotTell' | 'answer' | 'effect'>>,
): ReviewTransaction => ({
  canSee:
    t.direction === 'in'
      ? 'Money came in from a person, not a business. It is the first payment from this sender.'
      : 'Money left your account for another account.',
  cannotTell:
    t.direction === 'in'
      ? 'Whether it is pay, a gift, a loan or your own money. So we have not counted it as income.'
      : 'Whether it is spending or a move to your own account. So we have not counted it yet.',
  answer: null,
  effect: null,
  ...t,
});

function demoReview(): ReviewTransaction[] {
  return [
    tx({
      id: 'tx_tunde',
      profile: 'personal',
      direction: 'in',
      amount: 500_000,
      counterparty: 'Tunde Adeyemi',
      account: 'Sample Bank A · Savings',
      date: '2026-12-12T16:12:00Z',
      status: 'unknown',
      guess: null,
    }),
    tx({
      id: 'tx_cash',
      profile: 'personal',
      direction: 'in',
      amount: 150_000,
      counterparty: 'Cash deposit',
      account: 'Sample Bank A · Savings',
      date: '2026-12-09T10:02:00Z',
      status: 'unknown',
      guess: null,
      canSee: 'Cash was paid into your account at a branch.',
    }),
    tx({
      id: 'tx_opay',
      profile: 'personal',
      direction: 'out',
      amount: 200_000,
      counterparty: 'Opay •••• 5521',
      account: 'Sample Bank A · Savings',
      date: '2026-12-10T09:40:00Z',
      status: 'likely',
      guess: {
        kind: 'own_account',
        label: 'A move to another account in your name',
        confidence: 72,
        reasons: [
          'The name on the Opay account matches yours',
          '₦180,000 came back from it two days later',
          'You have sent money there 4 times this year',
        ],
      },
    }),
    tx({
      id: 'tx_pos',
      profile: 'personal',
      direction: 'in',
      amount: 85_000,
      counterparty: 'POS settlement',
      account: 'Sample Bank A · Savings',
      date: '2026-12-08T18:20:00Z',
      status: 'likely',
      guess: {
        kind: 'sale',
        label: 'A business sale',
        confidence: 88,
        reasons: ['It comes from a card terminal', 'Similar amounts arrive most evenings'],
      },
    }),
    tx({
      id: 'tx_salary',
      profile: 'personal',
      direction: 'in',
      amount: 720_000,
      counterparty: 'Brightwave Ltd',
      account: 'Sample Bank A · Savings',
      date: '2026-11-25T08:00:00Z',
      status: 'verified',
      guess: null,
      answer: 'salary',
      effect: 'Pay for work. Counted as income.',
    }),
    tx({
      id: 'tx_refund',
      profile: 'personal',
      direction: 'in',
      amount: 40_000,
      counterparty: 'Chika (refund)',
      account: 'Sample Bank A · Savings',
      date: '2026-11-20T12:00:00Z',
      status: 'verified',
      guess: null,
      answer: 'other',
      effect: 'A refund. Not counted as income.',
    }),
    ...[1, 2, 3, 4, 5].map((n) =>
      tx({
        id: `tx_biz_cash_${n}`,
        profile: 'business',
        direction: 'in',
        amount: [120_000, 95_000, 140_000, 80_000, 110_000][n - 1]!,
        counterparty: 'Cash deposit',
        account: 'Moniepoint · Business',
        date: `2026-12-${String(15 - n * 2).padStart(2, '0')}T17:00:00Z`,
        status: 'unknown',
        guess: null,
        canSee: 'Cash was paid into the business account.',
        cannotTell: 'Whether it is sales, a loan or your own money. So it is not counted as sales.',
      }),
    ),
    tx({
      id: 'tx_biz_pos',
      profile: 'business',
      direction: 'in',
      amount: 1_100_000,
      counterparty: 'POS income',
      account: 'Moniepoint · Business',
      date: '2026-12-14T20:00:00Z',
      status: 'likely',
      guess: {
        kind: 'sale',
        label: 'Business sales',
        confidence: 64,
        reasons: ['It comes from card terminals', 'It arrives on trading days'],
      },
    }),
    tx({
      id: 'tx_biz_supplier',
      profile: 'business',
      direction: 'out',
      amount: 260_000,
      counterparty: 'Mama Ngozi Foods',
      account: 'Moniepoint · Business',
      date: '2026-12-11T07:30:00Z',
      status: 'likely',
      guess: {
        kind: 'other',
        label: 'A supplier payment',
        confidence: 81,
        reasons: ['You pay this name every week', 'Amounts follow your sales'],
      },
    }),
  ];
}

function demoRecords(): ManualRecord[] {
  return [
    {
      id: 'rec_1',
      kind: 'money_in',
      amount: 38_000,
      note: 'Cash sales at the stall',
      date: '2026-12-14',
      profile: 'business',
      hasProof: true,
    },
    {
      id: 'rec_2',
      kind: 'money_out',
      amount: 12_500,
      note: 'Gas refill',
      date: '2026-12-13',
      profile: 'business',
      hasProof: false,
    },
    {
      id: 'rec_3',
      kind: 'owed_to_me',
      amount: 20_000,
      note: 'Mama Ngozi owes me',
      date: '2026-12-10',
      profile: 'business',
      hasProof: false,
    },
    {
      id: 'rec_4',
      kind: 'money_out',
      amount: 45_000,
      note: 'School fees',
      date: '2026-12-06',
      profile: 'personal',
      hasProof: true,
    },
  ];
}

const effectFor = (kind: AnswerKind, direction: 'in' | 'out'): string =>
  ({
    sale: 'Business sale. Added to business income.',
    salary: 'Pay for work. Counted as income.',
    gift: 'Family support. Not counted as income.',
    loan: 'A loan. Counted as money you owe, not income.',
    own_account:
      direction === 'in'
        ? 'Your own money. Not counted as income.'
        : 'Your own account. Not counted as spending.',
    other: 'Kept out of income until we know more.',
  })[kind];

/** T2: the user says what a payment was for. */
export function answerTransaction(
  s: CreditState,
  txId: string,
  kind: AnswerKind,
  applyToSender: boolean,
): ReviewTransaction | null {
  const t = s.toReview.find((x) => x.id === txId);
  if (!t) return null;
  const targets = applyToSender
    ? s.toReview.filter((x) => x.counterparty === t.counterparty && x.status !== 'verified')
    : [t];
  for (const x of targets.includes(t) ? targets : [...targets, t])
    Object.assign(x, { status: 'verified', answer: kind, effect: effectFor(kind, x.direction) });
  return t;
}

/** T3: the user confirms or rejects our guess. Rejected guesses become unknown. */
export function confirmTransaction(
  s: CreditState,
  txId: string,
  correct: boolean,
): ReviewTransaction | null {
  const t = s.toReview.find((x) => x.id === txId);
  if (!t || !t.guess) return null;
  if (correct)
    Object.assign(t, {
      status: 'verified',
      answer: t.guess.kind,
      effect: effectFor(t.guess.kind, t.direction),
    });
  else Object.assign(t, { status: 'unknown' });
  return t;
}

/** Highlights for Home, per profile. */
function highlights(profile: FinancialProfile): Summary['highlights'] {
  return profile === 'business'
    ? [
        { label: 'Sales', value: '+18%', note: 'in 3 months', tone: 'good', topic: 'income' },
        {
          label: 'Cash share',
          value: '46%',
          note: 'harder to verify',
          tone: 'watch',
          topic: 'consistency',
        },
        {
          label: 'Suppliers',
          value: 'On time',
          note: 'last 6 months',
          tone: 'good',
          topic: 'obligations',
        },
      ]
    : [
        { label: 'Income', value: 'Steady', note: 'Every month', tone: 'good', topic: 'income' },
        { label: 'Spending', value: '−8%', note: 'vs October', tone: 'good', topic: 'spending' },
        {
          label: 'Commitments',
          value: '43%',
          note: 'of income',
          tone: 'watch',
          topic: 'obligations',
        },
      ];
}

export function canLinkBank(s: CreditState) {
  return (
    s.sources.filter((x) => x.kind === 'bank' && x.status !== 'not_connected').length <
    MAX_LINKED_BANKS
  );
}

export function buildSummary(
  s: CreditState,
  period: Period,
  profile: FinancialProfile = 'personal',
): Summary {
  const pending = (s.toReview ?? []).filter(
    (x) => x.profile === profile && x.status !== 'verified',
  );
  const extra = {
    profile,
    profileLabel:
      profile === 'business' ? (s.profiles?.businessName ?? 'Your business') : 'Personal',
    highlights: highlights(profile),
    toReview: { count: pending.length, amount: pending.reduce((t, x) => t + x.amount, 0) },
  };
  const hasData =
    s.sources.some((x) => x.status !== 'not_connected') ||
    s.documents.some((d) => d.status === 'added');
  const k = period === '1M' ? 1 : period === '3M' ? 3 : 6;
  if (!hasData)
    return {
      period,
      ...extra,
      highlights: [],
      monthLabel: 'November 2026',
      net: 0,
      moneyIn: 0,
      moneyOut: 0,
      months: [],
      incomeSources: [],
      spending: [],
      activity: [],
      updatedAt: new Date().toISOString(),
    };
  const a = buildAnalysis(s, new Date().toISOString(), true, profile);
  const m = a.cashflow.months.slice(-Math.max(k, 6));
  const inSum = a.cashflow.months.slice(-k).reduce((t, x) => t + x.moneyIn, 0);
  const outSum = a.cashflow.months.slice(-k).reduce((t, x) => t + x.moneyOut, 0);
  return {
    period,
    ...extra,
    monthLabel: k === 1 ? 'November 2026' : `Last ${k} months`,
    net: inSum - outSum,
    moneyIn: inSum,
    moneyOut: outSum,
    months: m,
    incomeSources: a.income.sources.map((x) => ({ ...x, amount: x.amount * k })),
    spending: a.spending.categories.slice(0, 4).map((x) => ({ ...x, amount: x.amount * k })),
    activity: [
      {
        title: 'Invoice INV-0042 uploaded',
        detail: 'Yesterday · Sample Client',
        amount: 340_000,
        when: ago(D),
      },
      { title: 'Salary received', detail: '25 Nov · Bank', amount: 720_000, when: ago(9 * D) },
      { title: 'Rent paid', detail: '1 Nov · Bank', amount: -300_000, when: ago(33 * D) },
      {
        title: 'Mobile money transfer',
        detail: '28 Oct · Mobile money',
        amount: 45_000,
        when: ago(37 * D),
      },
    ],
    updatedAt: s.sources.find((x) => x.status === 'fresh')?.refreshedAt ?? new Date().toISOString(),
  };
}

export function startAnalysis(s: CreditState, sourceIds: string[]): Analysis {
  const broken = s.sources.find(
    (x) => sourceIds.includes(x.id) && x.status === 'reconnect' && x.kind === 'bank',
  );
  const a = buildAnalysis(s, new Date().toISOString(), false);
  if (broken) a.status = 'data_issue';
  s.analyses.unshift(a);
  return a;
}

/** Analyses finish about 4 seconds after they start. */
export function settle(a: Analysis): Analysis {
  if (a.status === 'in_progress' && Date.now() - Date.parse(a.createdAt) > 4000) {
    a.status = 'completed';
  }
  return a;
}

export function readDocuments(
  s: CreditState,
  files: Array<{ name: string; type: Document['type']; sizeKb: number }>,
): Document[] {
  return files.map((f) => {
    const dupe = s.documents.find((d) => d.name === f.name && d.status === 'added');
    const unreadable = /blurry/i.test(f.name);
    const isReceipt = f.type === 'receipt';
    const doc: Document = {
      id: id('doc'),
      name: f.name,
      type: f.type,
      sizeKb: f.sizeKb,
      status: unreadable ? 'unreadable' : 'needs_check',
      duplicateOf: dupe?.id ?? null,
      fields: unreadable
        ? []
        : isReceipt
          ? [
              {
                key: 'counterparty',
                label: 'Vendor',
                value: 'Sample Filling Station',
                confident: true,
              },
              { key: 'amount', label: 'Amount', value: '₦18,500', confident: false },
              { key: 'date', label: 'Date', value: '20 Nov 2026', confident: true },
              { key: 'category', label: 'Category', value: 'Transport', confident: true },
            ]
          : [
              { key: 'counterparty', label: 'Client', value: 'Sample Client', confident: true },
              { key: 'amount', label: 'Amount', value: '₦340,000', confident: true },
              { key: 'date', label: 'Date', value: '18 Nov 2026', confident: true },
              { key: 'category', label: 'Category', value: 'Client income', confident: true },
            ],
      addedAt: new Date().toISOString(),
    };
    s.documents.push(doc);
    return doc;
  });
}

export function connectProvider(s: CreditState, p: Provider): DataSource | null {
  if (p.name === 'Sample Bank C') return null;
  const kind = p.kind === 'bank' ? 'bank' : 'mobile_money';
  // Each bank is its own source (up to MAX_LINKED_BANKS); reuse an empty slot first.
  let src = s.sources.find((x) => x.kind === kind && x.status === 'not_connected');
  if (!src) {
    src = { ...s.sources.find((x) => x.kind === kind)!, id: id('src') };
    s.sources.push(src);
  }
  Object.assign(src, {
    title: kind === 'bank' ? p.name : src.title,
    provider: p.name,
    status: 'fresh',
    detail: 'Refreshed just now',
    refreshedAt: new Date().toISOString(),
    transactions: kind === 'bank' ? 248 : 96,
    period: 'Jun to Nov 2026',
  });
  s.alerts.unshift({
    id: id('al'),
    category: 'account',
    kind: 'connection',
    title: `${p.name} connected`,
    body: 'Your data was refreshed just now.',
    createdAt: new Date().toISOString(),
    unread: true,
    actionNeeded: false,
  });
  return src;
}

export function newReview(topic: string, description: string): Review {
  return {
    id: id('rv'),
    reference: `RV-${String(seq).slice(-4)}`,
    topic,
    description,
    status: 'submitted',
    createdAt: new Date().toISOString(),
    resolution: null,
  };
}

/** Canned TrustLayer Ask answers. Real answers come from the AI service with the user's own data. */
export function ask(question: string, s: CreditState): AskAnswer {
  const q = question.toLowerCase();
  if (/approve|loan|borrow|lend|should i/.test(q))
    return {
      kind: 'out_of_scope',
      text: 'I can show what a lender would see: your income rating and the accounts connected. I cannot say whether you would be approved, or whether you should borrow.',
      sources: [],
      followUps: ['What does a lender see?', 'How do I share my profile?'],
    };
  if (/wrong|incorrect|balance|mistake/.test(q))
    return {
      kind: 'handoff',
      text: 'I cannot change or correct account data. A TrustLayer specialist can review it with you.',
      sources: [],
      followUps: [],
    };
  if (/up to date|fresh|latest|old/.test(q))
    return {
      kind: 'needs_data',
      text: 'Your latest statement is from October, so the rating may change once newer data is added.',
      sources: [],
      followUps: [],
    };
  const docs = s.documents.filter((d) => d.status === 'added').length;
  return {
    kind: 'answer',
    text: `Medium reflects data quality and coverage, not the chance you will repay. Your connected accounts and ${docs} documents were read. Credit bureau data is not connected yet, so obligations may be incomplete.`,
    sources: s.sources
      .filter((x) => x.status !== 'not_connected')
      .map((x) => `${x.title} · ${x.provider ?? ''}`),
    followUps: ['What would improve coverage?', 'Show the evidence'],
  };
}
