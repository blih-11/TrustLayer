'use client';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { hospitalAuth } from './session';

function Guarded({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <hospitalAuth.Guard
      pathname={pathname}
      replace={router.replace}
      signInPath="/hospital/sign-in"
      homePath="/hospital"
    >
      {children}
    </hospitalAuth.Guard>
  );
}

/** Session, data cache and sign-in guard for every hospital portal page. */
export function HospitalRoot({ children }: { children: ReactNode }) {
  return (
    <hospitalAuth.Providers>
      <Guarded>{children}</Guarded>
    </hospitalAuth.Providers>
  );
}
