import {
  ApiRequestError,
  createOnboardingClient,
  createOnboardingMockFetch,
} from '@trustlayer/api-client';
import type { OrgKind } from '@trustlayer/types';

export const useMocks = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';

const storage = {
  load: () =>
    typeof window === 'undefined' ? null : localStorage.getItem('trustlayer.onboarding.mock.v1'),
  save: (d: string) => {
    try {
      localStorage.setItem('trustlayer.onboarding.mock.v1', d);
    } catch {
      /* storage full or blocked */
    }
  },
};

let mockFetch: typeof fetch | null = null;
const mock = () => (mockFetch ??= createOnboardingMockFetch({ storage }));

export const onboardingApi = createOnboardingClient({
  baseUrl: useMocks ? 'https://mock.trustlayer.local' : (process.env.NEXT_PUBLIC_API_URL ?? ''),
  fetch: useMocks ? (...a) => mock()(...a) : undefined,
});

/** The draft being worked on in this browser, per organisation kind. */
const key = (kind: OrgKind) => `trustlayer.onboarding.current.${kind}`;
export const currentId = {
  get: (kind: OrgKind) => (typeof window === 'undefined' ? null : localStorage.getItem(key(kind))),
  set: (kind: OrgKind, id: string) => localStorage.setItem(key(kind), id),
  clear: (kind: OrgKind) => localStorage.removeItem(key(kind)),
};

export const errorMessage = (e: unknown) =>
  e instanceof ApiRequestError
    ? e.message
    : 'Something went wrong. Check your connection and try again.';
