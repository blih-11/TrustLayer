import { ApiRequestError, createApiClient, createMockFetch } from '@trustlayer/api-client';

export const useMocks = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';
const isBrowser = typeof window !== 'undefined';

const KEY = 'trustlayer.web.session.v1';
const MOCK = 'trustlayer.web.mock.v2';

/** Signed-in session for the Credit and Healthcare web apps (one TrustLayer account). */
export const session = {
  get: (): string | null => (isBrowser ? localStorage.getItem(KEY) : null),
  set: (accessToken: string) => localStorage.setItem(KEY, accessToken),
  clear: () => localStorage.removeItem(KEY),
};

const storage = {
  load: () => (isBrowser ? localStorage.getItem(MOCK) : null),
  save: (d: string) => {
    try {
      localStorage.setItem(MOCK, d);
    } catch {
      /* storage full or blocked */
    }
  },
};
let mockFetch: typeof fetch | null = null;
const mock = () => (mockFetch ??= createMockFetch({ storage, latencyMs: 350 }));

export const api = createApiClient({
  baseUrl: useMocks ? 'https://mock.trustlayer.local' : (process.env.NEXT_PUBLIC_API_URL ?? ''),
  getAccessToken: () => session.get(),
  fetch: useMocks ? (...a) => mock()(...a) : undefined,
});

export const errorMessage = (e: unknown) =>
  e instanceof ApiRequestError
    ? e.message
    : 'Something went wrong. Check your connection and try again.';
export const isStatus = (e: unknown, s: number) => e instanceof ApiRequestError && e.status === s;
export const isUnavailable = (e: unknown) => !(e instanceof ApiRequestError) || e.status >= 500;

/** Remembers what a multi-step flow needs between pages (contact, setup token, hospital ref). */
const FLOW = 'trustlayer.web.flow.v1';
export type Flow = {
  phone?: string;
  email?: string;
  setupToken?: string;
  fullName?: string;
  reference?: string;
  masked?: string;
  /** NIN lookup shown on WV3 */
  nin?: { name: string; dateOfBirth: string; phoneMasked: string };
  /** Phone linked to the BVN (WV5) */
  bvnPhone?: string;
  /** Support reference when a check could not run (WV8) */
  failRef?: string;
};
export const flow = {
  get: (): Flow => {
    if (!isBrowser) return {};
    try {
      return JSON.parse(sessionStorage.getItem(FLOW) ?? '{}') as Flow;
    } catch {
      return {};
    }
  },
  set: (patch: Flow) => sessionStorage.setItem(FLOW, JSON.stringify({ ...flow.get(), ...patch })),
  clear: () => sessionStorage.removeItem(FLOW),
};

/** "+234 801 234 5678" / "08012345678" → "+2348012345678"; null if it is not a Nigerian mobile number. */
export function toE164(v: string): string | null {
  const d = v.replace(/\D/g, '');
  const local = d.startsWith('234') ? d.slice(3) : d.startsWith('0') ? d.slice(1) : d;
  return /^[789][01]\d{8}$/.test(local) ? `+234${local}` : null;
}
export const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
export const maskEmail = (e: string) => e.replace(/^(.)[^@]*/, '$1***');
export const maskPhone = (p: string) => `${p.slice(0, 4)} ••• ••• ${p.slice(-4)}`;
