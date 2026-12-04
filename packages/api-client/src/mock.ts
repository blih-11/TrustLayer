/**
 * In-memory stand-in for the TrustLayer API, so the apps work before every endpoint exists.
 * It follows the real API's status codes and error messages for the endpoints that exist,
 * and the PROPOSED contracts in @trustlayer/types for the rest.
 *
 * Test values: verification codes are always 123456. NIN or BVN ending in 1 is "not found".
 */
import type { Consent, ConsentPurpose, IdentityStatus, Profile } from '@trustlayer/types';

type User = {
  id: string;
  phone: string | null;
  email: string | null;
  pin: string | null;
  failedPins: number;
  lockedUntil: number;
  profile: Profile | null;
  enrollments: { credit: string | null; health: string | null };
  consents: Record<ConsentPurpose, boolean>;
  identity: IdentityStatus;
  pendingNin: string | null;
  createdAt: string;
};

export const mockDemoAccount = {
  phone: '+2348012345678',
  email: 'adaeze@company.com',
  pin: '135790',
  code: '123456',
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
    createdAt: now(),
  };
}

export function createMockFetch(opts: { latencyMs?: number } = {}): typeof fetch {
  const latency = opts.latencyMs ?? 450;
  const users: User[] = [];
  const setupTokens = new Map<string, string>(); // token → userId
  const access = new Map<string, string>(); // token → userId
  const refresh = new Map<string, string>(); // token → userId

  const demo = newUser({ phone: mockDemoAccount.phone, email: mockDemoAccount.email });
  demo.pin = mockDemoAccount.pin;
  demo.profile = { firstName: 'Adaeze', lastName: 'Okafor', dateOfBirth: '1992-03-12' };
  demo.enrollments = { credit: now(), health: now() };
  demo.consents = { ...demo.consents, bank_transactions: true, documents: true };
  demo.identity = { access: 'full', nin: 'verified', bvn: 'verified' };
  users.push(demo);

  const find = (b: { phone?: string; email?: string }) =>
    users.find((u) => (b.phone ? u.phone === b.phone : u.email === b.email));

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
  ) => [number, unknown] | Promise<[number, unknown]>;

  const routes: Array<[string, RegExp, boolean, Handler]> = [];
  const route = (method: string, path: string, auth: boolean, h: Handler) => {
    const re = new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$');
    routes.push([method, re, auth, h]);
  };

  // ---- Existing API ----
  route('POST', '/auth/register', false, (b) => {
    if (!find(b)) users.push(newUser(b));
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
    return [200, { phoneMasked: '•••• ••• 0000' }];
  });
  route('POST', '/identity/bvn/verify', true, (b, u) => {
    if (b.code !== mockDemoAccount.code) return [400, { error: 'That code is not right.' }];
    u!.identity.bvn = 'verified';
    if (u!.identity.nin === 'verified') u!.identity.access = 'full';
    return [200, u!.identity];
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
      const [status, payload] = await handler(body, user, match.groups ?? {});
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
