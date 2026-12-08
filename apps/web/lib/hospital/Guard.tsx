'use client';
import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LogoMark } from '@trustlayer/ui-web';
import { useHospitalSession } from './session';

const SIGN_IN = '/hospital/sign-in';

/** Sends signed-out staff to sign in (and back afterwards), and signed-in staff away from sign-in. */
export function HospitalGuard({ children }: { children: ReactNode }) {
  const { session } = useHospitalSession();
  const pathname = usePathname();
  const router = useRouter();
  const onSignIn = pathname === SIGN_IN;
  useEffect(() => {
    if (session.status === 'signedOut' && !onSignIn) {
      const q = new URLSearchParams({ next: pathname });
      if (session.expired) q.set('expired', '1');
      router.replace(`${SIGN_IN}?${q}`);
    }
    if (session.status === 'signedIn' && onSignIn) {
      const next = new URLSearchParams(window.location.search).get('next');
      router.replace(next?.startsWith('/hospital') ? next : '/hospital');
    }
  }, [session, onSignIn, pathname, router]);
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
