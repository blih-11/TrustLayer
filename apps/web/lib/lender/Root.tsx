'use client';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { lenderAuth } from './session';

function Guarded({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <lenderAuth.Guard
      pathname={pathname}
      replace={router.replace}
      signInPath="/lender/sign-in"
      homePath="/lender"
    >
      {children}
    </lenderAuth.Guard>
  );
}

/** Session, data cache and sign-in guard for every lender dashboard page. */
export function LenderRoot({ children }: { children: ReactNode }) {
  return (
    <lenderAuth.Providers>
      <Guarded>{children}</Guarded>
    </lenderAuth.Providers>
  );
}
