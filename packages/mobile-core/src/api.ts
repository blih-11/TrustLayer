import { Platform } from 'react-native';
import { ApiRequestError, createApiClient, createMockFetch } from '@trustlayer/api-client';
import { apiUrl, useMocks } from './config';
import { useSession } from './session';

// In the web preview the mock keeps its data in the browser, so a page reload keeps you signed in.
const webStorage =
  Platform.OS === 'web' && typeof globalThis.localStorage !== 'undefined'
    ? {
        load: () => globalThis.localStorage.getItem('trustlayer.mock.v1'),
        save: (d: string) => {
          try {
            globalThis.localStorage.setItem('trustlayer.mock.v1', d);
          } catch {
            /* full or blocked */
          }
        },
      }
    : undefined;

const baseFetch: typeof fetch = useMocks ? createMockFetch({ storage: webStorage }) : fetch;

let refreshing: Promise<boolean> | null = null;

/** Try once to swap the refresh token for a new pair. On failure, lock the session. */
async function refreshOnce(): Promise<boolean> {
  const { refreshToken, setTokens, lock } = useSession.getState();
  if (!refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const raw = createApiClient({ baseUrl: apiUrl, fetch: baseFetch });
      await setTokens(await raw.auth.refresh(refreshToken));
      return true;
    } catch {
      await lock('expired');
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** fetch that retries once after refreshing tokens when an authorised call gets 401. */
const authedFetch: typeof fetch = async (input, init) => {
  const res = await baseFetch(input, init);
  const hadAuth = new Headers(init?.headers).has('Authorization');
  if (res.status !== 401 || !hadAuth) return res;
  if (!(await refreshOnce())) return res;
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${useSession.getState().accessToken}`);
  return baseFetch(input, { ...init, headers });
};

export const api = createApiClient({
  baseUrl: apiUrl,
  fetch: authedFetch,
  getAccessToken: () => useSession.getState().accessToken,
});

export const devicePlatform = (Platform.OS === 'ios' ? 'ios' : 'android') as 'ios' | 'android';

/** Friendly message for any error a call can throw. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) return err.message;
  return 'Something went wrong. Check your connection and try again.';
}

export { ApiRequestError };
