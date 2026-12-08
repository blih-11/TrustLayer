import {
  ApiRequestError,
  createHospitalClient,
  createHospitalMockFetch,
} from '@trustlayer/api-client';

const KEY = 'trustlayer.hospital.session.v1';
const useMocks = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';

const storage = {
  load: () =>
    typeof window === 'undefined' ? null : localStorage.getItem('trustlayer.hospital.mock.v1'),
  save: (d: string) => {
    try {
      localStorage.setItem('trustlayer.hospital.mock.v1', d);
    } catch {
      /* storage full or blocked */
    }
  },
};

export const tokenStore = {
  get: () => (typeof window === 'undefined' ? null : localStorage.getItem(KEY)),
  set: (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY)),
};

let mockFetch: typeof fetch | null = null;
const mock = () => (mockFetch ??= createHospitalMockFetch({ storage }));

export const hospitalApi = createHospitalClient({
  baseUrl: useMocks ? 'https://mock.trustlayer.local' : (process.env.NEXT_PUBLIC_API_URL ?? ''),
  getAccessToken: () => tokenStore.get(),
  fetch: useMocks ? (...a) => mock()(...a) : undefined,
});

export const errorMessage = (e: unknown) =>
  e instanceof ApiRequestError
    ? e.message
    : 'Something went wrong. Check your connection and try again.';
export const isAuthError = (e: unknown) => e instanceof ApiRequestError && e.status === 401;
export const isForbidden = (e: unknown) => e instanceof ApiRequestError && e.status === 403;
