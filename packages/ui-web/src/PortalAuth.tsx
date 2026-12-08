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
import { LogoMark } from './Logo';

type Session<Me> =
  | { status: 'loading' }
  | { status: 'signedOut'; expired?: boolean }
  | ({ status: 'signedIn' } & Me);

type Ctx<Me> = {
  session: Session<Me>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

/**
 * Sign-in state for a staff portal: keeps the access token in localStorage, loads the
 * signed-in staff member, and ends the session on any 401 (shown as "session timed out").
 */
export function createPortalAuth<Me extends object>(opts: {
  tokenKey: string;
  me: () => Promise<Me>;
  login: (email: string, password: string) => Promise<Me & { accessToken: string }>;
  logout: () => Promise<unknown>;
  isAuthError: (e: unknown) => boolean;
}) {
  const tokens = {
    get: () => (typeof window === 'undefined' ? null : localStorage.getItem(opts.tokenKey)),
    set: (t: string | null) =>
      t ? localStorage.setItem(opts.tokenKey, t) : localStorage.removeItem(opts.tokenKey),
  };
  const Context = createContext<Ctx<Me> | null>(null);

  function Providers({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session<Me>>({ status: 'loading' });
    const expire = useCallback(() => {
      tokens.set(null);
      setSession({ status: 'signedOut', expired: true });
    }, []);
    const [client] = useState(
      () =>
        new QueryClient({
          queryCache: new QueryCache({ onError: (e) => opts.isAuthError(e) && expire() }),
          mutationCache: new MutationCache({ onError: (e) => opts.isAuthError(e) && expire() }),
          defaultOptions: {
            queries: {
              retry: (n, e) => !opts.isAuthError(e) && n < 1,
              staleTime: 5_000,
              refetchOnWindowFocus: false,
            },
          },
        }),
    );
    useEffect(() => {
      let live = true;
      (async () => {
        if (!tokens.get()) return live && setSession({ status: 'signedOut' });
        try {
          const m = await opts.me();
          if (live) setSession({ status: 'signedIn', ...m });
        } catch {
          tokens.set(null);
          if (live) setSession({ status: 'signedOut', expired: true });
        }
      })();
      return () => {
        live = false;
      };
    }, []);
    const value = useMemo<Ctx<Me>>(
      () => ({
        session,
        signIn: async (email, password) => {
          const { accessToken, ...me } = await opts.login(email, password);
          tokens.set(accessToken);
          client.clear();
          setSession({ status: 'signedIn', ...(me as unknown as Me) });
        },
        signOut: async () => {
          await opts.logout().catch(() => undefined);
          tokens.set(null);
          client.clear();
          setSession({ status: 'signedOut' });
        },
      }),
      [session, client],
    );
    return (
      <QueryClientProvider client={client}>
        <Context.Provider value={value}>{children}</Context.Provider>
      </QueryClientProvider>
    );
  }

  function useSession() {
    const c = useContext(Context);
    if (!c) throw new Error('useSession outside its Providers');
    return c;
  }

  /** The signed-in staff member. Only call inside the guarded portal. */
  function useMe() {
    const { session } = useSession();
    if (session.status !== 'signedIn') throw new Error('Not signed in');
    return session as Me;
  }

  /** Sends signed-out staff to sign in (and back afterwards), and signed-in staff away from sign-in. */
  function Guard({
    children,
    pathname,
    replace,
    signInPath,
    homePath,
  }: {
    children: ReactNode;
    pathname: string;
    replace: (href: string) => void;
    signInPath: string;
    homePath: string;
  }) {
    const { session } = useSession();
    const onSignIn = pathname === signInPath;
    useEffect(() => {
      if (session.status === 'signedOut' && !onSignIn) {
        const q = new URLSearchParams({ next: pathname });
        if (session.expired) q.set('expired', '1');
        replace(`${signInPath}?${q}`);
      }
      if (session.status === 'signedIn' && onSignIn) {
        const next = new URLSearchParams(window.location.search).get('next');
        replace(next?.startsWith(homePath) && next !== signInPath ? next : homePath);
      }
    }, [session, onSignIn, pathname, replace, signInPath, homePath]);
    const ready = onSignIn ? session.status === 'signedOut' : session.status === 'signedIn';
    if (!ready)
      return (
        <div
          className="flex min-h-screen items-center justify-center"
          role="status"
          aria-label="Loading"
        >
          <span className="animate-pulse">
            <LogoMark size={40} />
          </span>
        </div>
      );
    return children;
  }

  return { Providers, useSession, useMe, Guard, tokens };
}
