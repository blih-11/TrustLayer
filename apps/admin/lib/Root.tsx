'use client';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { adminAuth } from './session';

function Guarded({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <adminAuth.Guard
      pathname={pathname}
      replace={router.replace}
      signInPath="/sign-in"
      homePath="/"
    >
      {children}
    </adminAuth.Guard>
  );
}

/** Session, data cache and sign-in guard for the whole admin console. */
export function AdminRoot({ children }: { children: ReactNode }) {
  return (
    <adminAuth.Providers>
      <Guarded>{children}</Guarded>
    </adminAuth.Providers>
  );
}
