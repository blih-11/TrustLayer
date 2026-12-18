/**
 * In-memory stand-in for the TrustLayer API, so the apps work before every endpoint exists.
 * It follows the real API's status codes and error messages for the endpoints that exist,
 * and the PROPOSED contracts in @trustlayer/types for the rest.
 *
 * Test values: verification codes are always 123456. NIN or BVN ending in 1 is "not found".
 * NIN ending in 9: verification service unavailable. BVN ending in 2: name mismatch, a person reviews.
 */
import type {
  Consent,
  ConsentPurpose,
  FinancialProfile,
  IdentityStatus,
  Period,
  Profile,
} from '@trustlayer/types';
import {
  ask,
  buildSummary,
  answerTransaction,
  canLinkBank,
  confirmTransaction,
  connectProvider,
  demoCreditState,
  newCreditState,
  newReview,
  providers,
  readDocuments,
  settle,
  startAnalysis,
  type CreditState,
} from './mockCredit';
import {
  advance,
  demoHealthState,
  hospitals,
  newApplication,
  newHealthState,
  newSupport,
  startPatientApplication,
  startPayment,
  type HealthState,
} from './mockHealth';

type User = {
  id: string;
  phone: string | null;
  email: string | null;
  pin: string | null;
  password: string | null;
  failedPins: number;
  lockedUntil: number;
  profile: Profile | null;
  enrollments: { credit: string | null; health: string | null };
  consents: Record<ConsentPurpose, boolean>;
  identity: IdentityStatus;
  pendingNin: string | null;
  pendingBvn?: string | null;
  credit: CreditState;
  health: HealthState;
  createdAt: string;
};

export const mockDemoAccount = {
  phone: '+2348012345678',
  email: 'adaeze@company.com',
  pin: '135790',
  code: '123456',
  password: 'Trustlayer2026!',
};

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
const token = () => `${uuid()}${uuid()}`.replace(/-/g, '');
const now = () => new Date().toISOString();

const weakPins = new Set(['000000', '111111', '123456', '654321', '121212', '112233']);
const isWeak = (pin: string) => weakPins.has(pin) || /^(\d)\1+$/.test(pin);

function newUser(contact: { phone?: string; email?: string }): User {
  return {
    id: uuid(),
    phone: contact.phone ?? null,
    email: contact.email ?? null,
    pin: null,
    password: null,
    failedPins: 0,
    lockedUntil: 0,
    profile: null,
    enrollments: { credit: null, health: null },
    consents: {
      identity: true,
      bank_transactions: false,
      mobile_money: false,
      credit_bureau: false,
      documents: false,
    },
    identity: { access: 'basic', nin: 'not_started', bvn: 'not_started' },
    pendingNin: null,
    credit: newCreditState(),
    health: newHealthState(),
    createdAt: now(),
  };
}

export type MockStorage = { load: () => string | null; save: (data: string) => void };

export function createMockFetch(
  opts: { latencyMs?: number; storage?: MockStorage } = {},
): typeof fetch {
  const latency = opts.latencyMs ?? 450;
  const users: User[] = [];
  const setupTokens = new Map<string, string>(); // token → userId
  const access = new Map<string, string>(); // token → userId
  const refresh = new Map<string, string>(); // token → userId
  const save = () =>
    opts.storage?.save(
      JSON.stringify({
        users,
        setupTokens: [...setupTokens],
        access: [...access],
        refresh: [...refresh],
      }),
    );
  const restored = (() => {
    try {
      const raw = opts.storage?.load();
      if (!raw) return false;
      const d = JSON.parse(raw);
      users.push(...d.users);
      d.setupTokens.forEach(([k, v]: [string, string]) => setupTokens.set(k, v));
      d.access.forEach(([k, v]: [string, string]) => access.set(k, v));
      d.refresh.forEach(([k, v]: [string, string]) => refresh.set(k, v));
      return true;
    } catch {
      return false;
    }
  })();

  if (!restored) seedDemo();
  function seedDemo() {
    const demo = newUser({ phone: mockDemoAccount.phone, email: mockDemoAccount.email });
    demo.pin = mockDemoAccount.pin;
    demo.password = mockDemoAccount.password;
    demo.profile = { firstName: 'Adaeze', lastName: 'Okafor', dateOfBirth: '1992-03-12' };
    demo.enrollments = { credit: now(), health: now() };
    demo.consents = { ...demo.consents, bank_transactions: true, documents: true };
    demo.identity = { access: 'full', nin: 'verified', bvn: 'verified' };
    demo.credit = demoCreditState();
    demo.health = demoHealthState();
    users.push(demo);
  }

  const find = (b: { phone?: string; email?: string }) =>
    users.find((u) =>
      b.phone ? u.phone === b.phone : u.email === b.email || u.profile?.email === b.email,
    );

  const issue = (userId: string, deviceId = uuid()) => {
    const a = token();
    const r = token();
    access.set(a, userId);
    refresh.set(r, userId);
    return { accessToken: a, refreshToken: r, deviceId, expiresIn: 900 };
  };

  const consentList = (u: User): Consent[] =>
    (Object.keys(u.consents) as ConsentPurpose[]).map((purpose) => ({
      purpose,
      granted: u.consents[purpose],
      required: purpose === 'identity',
      updatedAt: u.createdAt,
      expiresAt: null,
    }));

  type Handler = (
    body: any,
    user: User | null,
    params: Record<string, string>,
    query: URLSearchParams,
  ) => [number, unknown] | Promise<[number, unknown]>;

  const routes: Array<[string, RegExp, boolean, Handler]> = [];
  const route = (method: string, path: string, auth: boolean, h: Handler) => {
    const re = new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$');
    routes.push([method, re, auth, h]);
  };

  // ---- Existing API ----
  route('POST', '/auth/register', false, (b) => {
    const existing = find(b);
    if (!existing) {
      const u = newUser(b);
      u.password = b.password ?? null;
      users.push(u);
    } else if (!existing.pin && b.password) existing.password = b.password;
    return [202, { message: 'If the details are valid, a verification code has been sent.' }];
  });
  route('POST', '/auth/verify', false, (b) => {
    const u = find(b);
    if (!u || b.code !== mockDemoAccount.code) return [400, { error: 'Invalid or expired code' }];
    const t = token();
    setupTokens.set(t, u.id);
    return [200, { verified: true, setupToken: t, hasPin: Boolean(u.pin) }];
  });
  const pinFlow =
    (kind: 'setup' | 'trust' | 'reset'): Handler =>
    (b) => {
      const userId = setupTokens.get(b.setupToken);
      const u = users.find((x) => x.id === userId);
      if (!u) return [401, { error: 'Invalid or expired setup token' }];
      if (kind === 'trust') {
        if (u.pin !== b.pin) return [401, { error: 'Invalid credentials' }];
      } else {
        if (isWeak(b.pin)) return [400, { error: 'PIN is too easy to guess' }];
        if (kind === 'setup' && u.pin)
          return [409, { error: 'Unable to set PIN for this account' }];
        u.pin = b.pin;
        u.failedPins = 0;
        u.lockedUntil = 0;
      }
      setupTokens.delete(b.setupToken);
      return [201, issue(u.id)];
    };
  route('POST', '/auth/pin', false, pinFlow('setup'));
  route('POST', '/auth/device', false, pinFlow('trust'));
  route('POST', '/auth/pin/reset', false, pinFlow('reset'));
  route('POST', '/auth/pin/change', true, (b, u) => {
    if (u!.pin !== b.currentPin) return [401, { error: 'Incorrect PIN' }];
    if (isWeak(b.newPin)) return [400, { error: 'PIN is too easy to guess' }];
    u!.pin = b.newPin;
    return [204, null];
  });
  route('POST', '/auth/login', false, (b) => {
    const u = find(b);
    if (!u || !u.pin) return [401, { error: 'Invalid credentials' }];
    if (u.lockedUntil > Date.now())
      return [
        423,
        {
          error: 'Too many attempts. Try again later.',
          retryAfterSeconds: Math.ceil((u.lockedUntil - Date.now()) / 1000),
        },
      ];
    if (u.pin !== b.pin) {
      u.failedPins += 1;
      if (u.failedPins >= 5) {
        u.lockedUntil = Date.now() + 15 * 60 * 1000;
        u.failedPins = 0;
        return [423, { error: 'Too many attempts. Try again later.', retryAfterSeconds: 900 }];
      }
      return [401, { error: 'Invalid credentials' }];
    }
    u.failedPins = 0;
    const { deviceId: _d, ...pair } = issue(u.id, b.deviceId);
    return [200, pair];
  });
  route('POST', '/auth/login/password', false, (b) => {
    const u = find(b);
    if (u && u.lockedUntil > Date.now())
      return [
        423,
        {
          error: 'Too many attempts. Try again later.',
          retryAfterSeconds: Math.ceil((u.lockedUntil - Date.now()) / 1000),
        },
      ];
    if (!u || !u.password || u.password !== b.password) {
      if (u) {
        u.failedPins += 1;
        if (u.failedPins >= 5) {
          u.lockedUntil = Date.now() + 15 * 60 * 1000;
          u.failedPins = 0;
        }
      }
      return [401, { error: 'Email or password is incorrect' }];
    }
    u.failedPins = 0;
    const t = token();
    setupTokens.set(t, u.id);
    return [200, { verified: true, setupToken: t, hasPin: Boolean(u.pin) }];
  });
  route('POST', '/auth/password/forgot', false, () => [
    202,
    { message: 'If an account matches, we sent a code.' },
  ]);
  route('POST', '/auth/password/reset', false, (b) => {
    const userId = setupTokens.get(b.setupToken);
    const u = users.find((x) => x.id === userId);
    if (!u) return [401, { error: 'This reset link has expired. Start again.' }];
    if (typeof b.password !== 'string' || b.password.length < 10)
      return [400, { error: 'Use at least 10 characters.' }];
    u.password = b.password;
    setupTokens.delete(b.setupToken);
    for (const [k, v] of refresh) if (v === u.id) refresh.delete(k);
    for (const [k, v] of access) if (v === u.id) access.delete(k);
    return [204, null];
  });
  route('POST', '/auth/web-session', false, (b) => {
    const userId = setupTokens.get(b.setupToken);
    const u = users.find((x) => x.id === userId);
    if (!u) return [401, { error: 'This sign-in has expired. Start again.' }];
    setupTokens.delete(b.setupToken);
    return [200, issue(u.id)];
  });
  route('POST', '/auth/step-up', true, (b, u) => {
    if (u!.pin !== b.pin) return [401, { error: 'Incorrect PIN' }];
    return [204, null];
  });
  route('POST', '/auth/refresh', false, (b) => {
    const userId = refresh.get(b.refreshToken);
    if (!userId) return [401, { error: 'Session expired. Please sign in again.' }];
    refresh.delete(b.refreshToken);
    const { deviceId: _d, ...pair } = issue(userId);
    return [200, pair];
  });
  route('POST', '/auth/logout', false, (b) => {
    refresh.delete(b.refreshToken);
    return [204, null];
  });
  route('POST', '/auth/logout-all', true, (_b, u) => {
    for (const [k, v] of refresh) if (v === u!.id) refresh.delete(k);
    for (const [k, v] of access) if (v === u!.id) access.delete(k);
    return [204, null];
  });
  route('GET', '/me', true, (_b, u) => [
    200,
    {
      id: u!.id,
      email: u!.email,
      phone: u!.phone,
      status: u!.pin ? 'active' : 'pending',
      email_verified: Boolean(u!.email),
      phone_verified: Boolean(u!.phone),
      created_at: u!.createdAt,
    },
  ]);

  // ---- Proposed ----
  route('GET', '/me/profile', true, (_b, u) => [200, u!.profile]);
  route('PATCH', '/me/profile', true, (b, u) => {
    u!.profile = { ...u!.profile, ...b };
    return [200, u!.profile];
  });
  route('GET', '/me/enrollments', true, (_b, u) => [200, u!.enrollments]);
  route('POST', '/me/enrollments/:space', true, (_b, u, p) => {
    const s = p.space as 'credit' | 'health';
    u!.enrollments[s] = u!.enrollments[s] ?? now();
    return [200, u!.enrollments];
  });
  route('GET', '/consents', true, (_b, u) => [200, consentList(u!)]);
  route('PUT', '/consents/:purpose', true, (b, u, p) => {
    const purpose = p.purpose as ConsentPurpose;
    if (!(purpose in u!.consents)) return [404, { error: 'Not found' }];
    if (purpose === 'identity' && !b.granted)
      return [409, { error: 'Identity details are required while the account is open' }];
    u!.consents[purpose] = Boolean(b.granted);
    return [200, consentList(u!).find((c) => c.purpose === purpose)];
  });
  route('GET', '/identity', true, (_b, u) => [200, u!.identity]);
  route('POST', '/identity/nin', true, (b, u) => {
    if (!/^\d{11}$/.test(b.nin ?? '')) return [400, { error: 'Invalid request' }];
    if (b.nin.endsWith('1'))
      return [404, { error: 'We could not find this NIN. Check the digits and try again.' }];
    if (b.nin.endsWith('9'))
      return [503, { error: 'We could not reach the verification service. Nothing was saved.' }];
    u!.pendingNin = b.nin;
    u!.identity.nin = 'pending';
    const first = u!.profile?.firstName ?? 'Adaeze';
    const last = u!.profile?.lastName ?? 'Okafor';
    return [
      200,
      {
        name: `${last.toUpperCase()} ${first[0]}.`,
        dateOfBirth: u!.profile?.dateOfBirth ?? '1992-03-12',
        phoneMasked: '•••• ••• 0000',
      },
    ];
  });
  route('POST', '/identity/nin/confirm', true, (b, u) => {
    u!.identity.nin = b.confirmed ? 'verified' : 'failed';
    return [200, u!.identity];
  });
  route('POST', '/identity/bvn', true, (b, u) => {
    if (!/^\d{11}$/.test(b.bvn ?? '')) return [400, { error: 'Invalid request' }];
    if (b.bvn.endsWith('1'))
      return [404, { error: 'We could not find this BVN. Check the digits and try again.' }];
    u!.identity.bvn = 'pending';
    u!.pendingBvn = b.bvn;
    return [200, { phoneMasked: '•••• ••• 0000' }];
  });
  route('POST', '/identity/bvn/verify', true, (b, u) => {
    if (b.code !== mockDemoAccount.code) return [400, { error: 'That code is not right.' }];
    if (u!.pendingBvn?.endsWith('2')) {
      u!.identity.access = 'in_review';
      return [200, u!.identity];
    }
    u!.identity.bvn = 'verified';
    if (u!.identity.nin === 'verified') u!.identity.access = 'full';
    return [200, u!.identity];
  });

  // ---- Proposed: Credit space ----
  route('GET', '/data/sources', true, (_b, u) => [200, u!.credit.sources]);
  route('GET', '/data/providers', true, () => [200, providers]);
  route('POST', '/data/connections', true, (b, u) => {
    const p = providers.find((x) => x.id === b.providerId);
    if (!p) return [404, { error: 'Not found' }];
    if (p.kind === 'bank' && !canLinkBank(u!.credit))
      return [
        409,
        { error: 'You can link up to 5 banks. Remove one to add another, or upload a statement.' },
      ];
    const src = connectProvider(u!.credit, p);
    return src ? [201, src] : [502, { error: `${p.name} did not respond. Nothing was changed.` }];
  });
  route('DELETE', '/data/sources/:id', true, (_b, u, p) => {
    const src = u!.credit.sources.find((x) => x.id === p.id);
    if (!src) return [404, { error: 'Not found' }];
    Object.assign(src, {
      status: 'not_connected',
      provider: null,
      detail: 'Not connected',
      refreshedAt: null,
      transactions: 0,
    });
    return [204, null];
  });
  route('GET', '/documents', true, (_b, u) => [
    200,
    u!.credit.documents.filter((d) => d.status === 'added'),
  ]);
  route('POST', '/documents', true, (b, u) => [201, readDocuments(u!.credit, b.files ?? [])]);
  route('PATCH', '/documents/:id', true, (b, u, p) => {
    const d = u!.credit.documents.find((x) => x.id === p.id);
    if (!d) return [404, { error: 'Not found' }];
    if (b.fields) d.fields = b.fields;
    if (b.confirm) d.status = 'added';
    return [200, d];
  });
  route('DELETE', '/documents/:id', true, (_b, u, p) => {
    u!.credit.documents = u!.credit.documents.filter((x) => x.id !== p.id);
    return [204, null];
  });
  route('GET', '/summary', true, (_b, u, _p, q) => [
    200,
    buildSummary(
      u!.credit,
      (q.get('period') ?? '1M') as Period,
      (q.get('profile') ?? 'personal') as FinancialProfile,
    ),
  ]);
  route('GET', '/me/financial-profiles', true, (_b, u) => [200, u!.credit.profiles]);
  route('PUT', '/me/financial-profiles', true, (b, u) => {
    const kinds = (b.kinds ?? []).filter((k: string) => k === 'personal' || k === 'business');
    if (!kinds.length) return [400, { error: 'Choose at least one profile' }];
    u!.credit.profiles = {
      kinds,
      businessName: kinds.includes('business') ? b.businessName || 'Your business' : null,
    };
    return [200, u!.credit.profiles];
  });
  route('GET', '/transactions/review', true, (_b, u, _p, q) => {
    const profile = q.get('profile') ?? 'personal';
    const items = u!.credit.toReview.filter((x) => x.profile === profile);
    return [
      200,
      { reviewed: items.filter((x) => x.status === 'verified').length, total: items.length, items },
    ];
  });
  route('POST', '/transactions/:id/answer', true, (b, u, p) => {
    const t = answerTransaction(u!.credit, p.id!, b.kind, Boolean(b.applyToSender));
    return t ? [200, t] : [404, { error: 'Not found' }];
  });
  route('POST', '/transactions/:id/confirm', true, (b, u, p) => {
    const t = confirmTransaction(u!.credit, p.id!, Boolean(b.correct));
    return t ? [200, t] : [404, { error: 'Not found' }];
  });
  route('GET', '/records', true, (_b, u) => [200, u!.credit.records]);
  route('POST', '/records', true, (b, u) => {
    if (!(b.amount > 0)) return [400, { error: 'Enter an amount' }];
    if (!b.note?.trim()) return [400, { error: 'Say what it was for' }];
    const r = { ...b, id: `rec_${Date.now()}` };
    u!.credit.records.unshift(r);
    return [201, r];
  });
  route('GET', '/analyses', true, (_b, u) => [
    200,
    u!.credit.analyses
      .map((a) => settle(a))
      .map((a) => ({ id: a.id, createdAt: a.createdAt, status: a.status, headline: a.headline })),
  ]);
  route('GET', '/analyses/latest', true, (_b, u, _p, q) => {
    const profile = q.get('profile') ?? 'personal';
    const a = u!.credit.analyses.find((x) => (x.profile ?? 'personal') === profile);
    return a ? [200, settle(a)] : [404, { error: 'No analysis yet' }];
  });
  route('GET', '/analyses/:id', true, (_b, u, p) => {
    const a = u!.credit.analyses.find((x) => x.id === p.id);
    return a ? [200, settle(a)] : [404, { error: 'Not found' }];
  });
  route('POST', '/analyses', true, (b, u) => {
    if (u!.identity.access !== 'full')
      return [403, { error: 'Verify your NIN and BVN to run an analysis.' }];
    if (!b.consent) return [400, { error: 'Permission is required' }];
    const usable =
      u!.credit.sources.some((x) => x.status !== 'not_connected') ||
      u!.credit.documents.some((d) => d.status === 'added');
    if (!usable) return [400, { error: 'Add an account or documents first.' }];
    return [201, startAnalysis(u!.credit, b.sourceIds ?? [])];
  });
  route('POST', '/analyses/:id/unusual/:item', true, (b, u, p) => {
    const a = u!.credit.analyses.find((x) => x.id === p.id);
    const item = a?.unusual.items.find((x) => x.id === p.item);
    if (!item) return [404, { error: 'Not found' }];
    item.status = b.status;
    return [200, a];
  });
  route('GET', '/reviews', true, (_b, u) => [200, u!.credit.reviews]);
  route('POST', '/reviews', true, (b, u) => {
    const r = newReview(b.topic, b.description);
    u!.credit.reviews.unshift(r);
    return [201, r];
  });
  route('GET', '/alerts', true, (_b, u) => [200, u!.credit.alerts]);
  route('POST', '/alerts/:id/read', true, (_b, u, p) => {
    const a = u!.credit.alerts.find((x) => x.id === p.id);
    if (a) a.unread = false;
    return [204, null];
  });
  route('POST', '/alerts/:id/respond', true, (_b, u, p) => {
    const a = u!.credit.alerts.find((x) => x.id === p.id);
    if (a) Object.assign(a, { unread: false, actionNeeded: false });
    return [204, null];
  });
  route('GET', '/me/devices', true, (_b, u) => [200, u!.credit.devices]);
  route('DELETE', '/me/devices/:id', true, (_b, u, p) => {
    u!.credit.devices = u!.credit.devices.filter((d) => d.id !== p.id || d.current);
    return [204, null];
  });
  route('POST', '/ask', true, (b, u) => [200, ask(String(b.question ?? ''), u!.credit)]);
  route('POST', '/me/export', true, () => [
    202,
    { message: 'We will email your data within 48 hours.' },
  ]);
  route('DELETE', '/me', true, (_b, u) => {
    const i = users.indexOf(u!);
    if (i >= 0) users.splice(i, 1);
    return [204, null];
  });

  // ---- Proposed: Healthcare space ----
  const app = (u: User, appId: string | undefined) => {
    advance(u.health);
    return u.health.applications.find((x) => x.id === appId);
  };
  const ok = (a: unknown) => [200, a] as [number, unknown];
  route('GET', '/health/hospitals', true, (_b, _u, _p, q) => {
    const term = (q.get('q') ?? '').toLowerCase();
    const near = q.get('near') === '1';
    let list = hospitals.filter(
      (h) =>
        !term ||
        `${h.name} ${h.city} ${h.area} ${h.services.join(' ')}`.toLowerCase().includes(term),
    );
    if (near)
      list = list
        .filter((h) => h.distanceKm !== null)
        .sort((a, b) => a.distanceKm! - b.distanceKm!);
    return ok(list);
  });
  route('GET', '/health/hospitals/:id', true, (_b, _u, p) => {
    const h = hospitals.find((x) => x.id === p.id);
    return h ? ok(h) : [404, { error: 'Not found' }];
  });
  route('POST', '/health/hospital-requests', true, () => [
    201,
    { message: 'Thanks. We will contact the hospital and let you know.' },
  ]);
  route('GET', '/health/requests/:ref', false, (_b, _u, p) => {
    const ref = decodeURIComponent(p.ref ?? '');
    if (!/^HF-\d{4}-\d{4}$/.test(ref)) return [404, { error: 'We could not find that request.' }];
    const claimed = users.some((x) => x.health.applications.some((a) => a.reference === ref));
    return [
      200,
      {
        reference: ref,
        hospitalName: 'Crystalline Medicare',
        treatmentTotal: 500_000,
        initialContribution: 100_000,
        status: claimed ? 'already_claimed' : 'ready_to_apply',
      },
    ];
  });
  route('POST', '/health/requests/:ref/claim', true, (_b, u, p) => {
    const ref = decodeURIComponent(p.ref ?? '');
    const mine = u!.health.applications.find((a) => a.reference === ref);
    if (mine) return [200, mine];
    const a = newApplication('hsp_crystal', 500_000, 'hospital', 'Lekki');
    a.reference = ref;
    u!.health.applications.unshift(a);
    return [201, a];
  });
  route('GET', '/health/applications', true, (_b, u) => {
    advance(u!.health);
    return ok(u!.health.applications);
  });
  route('GET', '/health/applications/:id', true, (_b, u, p) => {
    const a = app(u!, p.id);
    return a ? ok(a) : [404, { error: 'Not found' }];
  });
  route('POST', '/health/applications', true, (b, u) => {
    const a = startPatientApplication(
      u!.health,
      b.hospitalId,
      String(b.billReference ?? ''),
      b.branch ?? null,
    );
    if (!a)
      return [
        404,
        { error: 'We could not find that bill reference. Check it with your hospital.' },
      ];
    return [201, a];
  });
  route('POST', '/health/applications/:id/consent', true, (b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    a.consentGiven = Boolean(b.granted);
    if (b.granted) u!.consents.bank_transactions = true;
    a.updatedAt = now();
    return ok(a);
  });
  route('POST', '/health/applications/:id/bank', true, (b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    if (b.providerId === 'prv_c')
      return [502, { error: 'Sample Bank C did not respond. Nothing was changed.' }];
    a.bankConnected = true;
    return ok(a);
  });
  route('POST', '/health/applications/:id/link-profile', true, (b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    if (!a.consentGiven) return [400, { error: 'Permission is required.' }];
    if (b.providerId) {
      const pr = providers.find((x) => x.id === b.providerId);
      if (!pr) return [404, { error: 'Not found' }];
      if (!connectProvider(u!.credit, pr))
        return [
          502,
          { error: `${pr.name} did not respond, so your Credit profile is not set up yet.` },
        ];
    } else if (!u!.credit.sources.some((x) => x.status !== 'not_connected')) {
      return [400, { error: 'You do not have a Credit profile yet. Connect your bank first.' }];
    }
    Object.assign(a, { profileLinked: true, bankConnected: true, updatedAt: now() });
    return ok(a);
  });
  route('POST', '/health/applications/:id/assess', true, (_b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    if (u!.identity.access !== 'full') return [403, { error: 'Verify your NIN and BVN first.' }];
    if (!a.consentGiven) return [400, { error: 'Permission is required.' }];
    if (!a.profileLinked) return [400, { error: 'Link your TrustLayer Credit profile first.' }];
    Object.assign(a, { status: 'awaiting_assessment', statusNote: null, updatedAt: now() });
    return ok(a);
  });
  route('POST', '/health/applications/:id/offer', true, (b, u, p) => {
    const a = app(u!, p.id);
    if (!a?.offer) return [404, { error: 'Not found' }];
    if (Date.parse(a.offer.expiresAt) < Date.now())
      return [410, { error: 'This offer has expired.' }];
    Object.assign(
      a,
      b.accept
        ? { status: 'awaiting_agreement' }
        : { status: 'cancelled', statusNote: 'You declined the offer.' },
      { updatedAt: now() },
    );
    return ok(a);
  });
  route('POST', '/health/applications/:id/agreement', true, (_b, u, p) => {
    const a = app(u!, p.id);
    if (!a || a.status !== 'awaiting_agreement') return [409, { error: 'Accept the offer first.' }];
    Object.assign(a, { status: 'awaiting_deposit', agreementAcceptedAt: now(), updatedAt: now() });
    return ok(a);
  });
  route('POST', '/health/applications/:id/info', true, (_b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    Object.assign(a, {
      status: 'under_review',
      statusNote: 'Thanks. A person is reviewing what you sent.',
      updatedAt: now(),
    });
    return ok(a);
  });
  route('POST', '/health/applications/:id/cancel', true, (_b, u, p) => {
    const a = app(u!, p.id);
    if (!a) return [404, { error: 'Not found' }];
    Object.assign(a, {
      status: 'cancelled',
      statusNote: 'You cancelled this request.',
      updatedAt: now(),
    });
    return ok(a);
  });
  route('POST', '/health/payments', true, (b, u) => {
    const a = app(u!, b.applicationId);
    if (!a) return [404, { error: 'Not found' }];
    if (b.kind === 'deposit' && a.status !== 'awaiting_deposit')
      return [409, { error: 'Sign the agreement first.' }];
    if (b.kind === 'early_repayment' && !a.plan?.earlyRepaymentAllowed)
      return [409, { error: 'Early repayment is not available for this plan.' }];
    return [201, startPayment(u!.health, a, b.kind, Number(b.amount), b.method)];
  });
  route('GET', '/health/payments', true, (_b, u) => {
    advance(u!.health);
    return ok(u!.health.payments);
  });
  route('GET', '/health/payments/:id', true, (_b, u, p) => {
    advance(u!.health);
    const x = u!.health.payments.find((y) => y.id === p.id);
    return x ? ok(x) : [404, { error: 'Not found' }];
  });
  route('GET', '/health/pay-methods', true, (_b, u) => ok(u!.health.methods));
  route('POST', '/health/pay-methods', true, (b, u) => {
    const m = {
      id: `pm_${Date.now()}`,
      kind: b.kind,
      label: b.label,
      detail: b.detail,
      isDefault: u!.health.methods.length === 0,
      balance: b.kind === 'wallet' ? 0 : null,
    };
    u!.health.methods.push(m);
    return [201, m];
  });
  route('DELETE', '/health/pay-methods/:id', true, (_b, u, p) => {
    u!.health.methods = u!.health.methods.filter((m) => m.id !== p.id);
    return [204, null];
  });
  route('POST', '/health/pay-methods/:id/default', true, (_b, u, p) => {
    u!.health.methods.forEach((m) => (m.isDefault = m.id === p.id));
    return ok(u!.health.methods);
  });
  route('GET', '/health/support', true, (_b, u) => ok(u!.health.support));
  route('POST', '/health/support', true, (b, u) => {
    const r = newSupport(b.subject, b.text, b.kind ?? 'question');
    u!.health.support.unshift(r);
    return [201, r];
  });
  route('GET', '/health/notices', true, (_b, u) => {
    advance(u!.health);
    return ok(u!.health.notices);
  });
  route('POST', '/health/notices/read', true, (_b, u) => {
    u!.health.notices.forEach((n) => (n.unread = false));
    return [204, null];
  });

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.toString());
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    await new Promise((r) => setTimeout(r, latency));

    for (const [m, re, auth, handler] of routes) {
      const match = m === method ? re.exec(url.pathname) : null;
      if (!match) continue;
      let user: User | null = null;
      if (auth) {
        const header = new Headers(init?.headers).get('Authorization') ?? '';
        const userId = access.get(header.replace('Bearer ', ''));
        user = users.find((u) => u.id === userId) ?? null;
        if (!user) return json(401, { error: 'Unauthorized' });
      }
      const [status, payload] = await handler(body, user, match.groups ?? {}, url.searchParams);
      if (method !== 'GET') save();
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
