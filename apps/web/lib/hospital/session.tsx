'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Branch, HospitalStaff } from '@trustlayer/types';
import { hospitalApi, isAuthError, tokenStore } from './api';

type Session =
  | { status: 'loading' }
  | { status: 'signedOut'; expired?: boolean }
  | {
      status: 'signedIn';
      staff: HospitalStaff;
      hospital: { id: string; name: string; branches: Branch[] };
    };

type Ctx = {
  session: Session;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};
const SessionContext = createContext<Ctx | null>(null);

export function HospitalProviders({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const expire = useCallback(() => {
    tokenStore.set(null);
    setSession({ status: 'signedOut', expired: true });
  }, []);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: (e) => isAuthError(e) && expire() }),
        mutationCache: new MutationCache({ onError: (e) => isAuthError(e) && expire() }),
        defaultOptions: {
          queries: {
            retry: (n, e) => !isAuthError(e) && n < 1,
            staleTime: 5_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  useEffect(() => {
    let live = true;
    (async () => {
      if (!tokenStore.get()) return live && setSession({ status: 'signedOut' });
      try {
        const m = await hospitalApi.me();
        if (live) setSession({ status: 'signedIn', ...m });
      } catch {
        tokenStore.set(null);
        if (live) setSession({ status: 'signedOut', expired: true });
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      session,
      signIn: async (email, password) => {
        const r = await hospitalApi.login(email, password);
        tokenStore.set(r.accessToken);
        client.clear();
        setSession({ status: 'signedIn', staff: r.staff, hospital: r.hospital });
      },
      signOut: async () => {
        await hospitalApi.logout().catch(() => undefined);
        tokenStore.set(null);
        client.clear();
        setSession({ status: 'signedOut' });
      },
    }),
    [session, client],
  );

  return (
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
    </QueryClientProvider>
  );
}

export function useHospitalSession() {
  const c = useContext(SessionContext);
  if (!c) throw new Error('useHospitalSession outside HospitalProviders');
  return c;
}

/** The signed-in staff member. Only call inside the guarded portal. */
export function useMe() {
  const { session } = useHospitalSession();
  if (session.status !== 'signedIn') throw new Error('Not signed in');
  return session;
}
