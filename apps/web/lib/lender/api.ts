import { ApiRequestError, createLenderClient, createLenderMockFetch } from '@trustlayer/api-client';

const useMocks = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';
const storage = {
  load: () =>
    typeof window === 'undefined' ? null : localStorage.getItem('trustlayer.lender.mock.v1'),
  save: (d: string) => {
    try {
      localStorage.setItem('trustlayer.lender.mock.v1', d);
    } catch {
      /* storage full or blocked */
    }
  },
};
let mockFetch: typeof fetch | null = null;
const mock = () => (mockFetch ??= createLenderMockFetch({ storage }));

export const TOKEN_KEY = 'trustlayer.lender.session.v1';
export const lenderApi = createLenderClient({
  baseUrl: useMocks ? 'https://mock.trustlayer.local' : (process.env.NEXT_PUBLIC_API_URL ?? ''),
  getAccessToken: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY)),
  fetch: useMocks ? (...a) => mock()(...a) : undefined,
});

export const errorMessage = (e: unknown) =>
  e instanceof ApiRequestError
    ? e.message
    : 'Something went wrong. Check your connection and try again.';
export const isAuthError = (e: unknown) => e instanceof ApiRequestError && e.status === 401;
