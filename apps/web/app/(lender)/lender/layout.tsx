import type { ReactNode } from 'react';
import { LenderRoot } from '../../../lib/lender/Root';

export const metadata = {
  title: { default: 'Lender dashboard', template: '%s · Lender dashboard · TrustLayer' },
};

export default function LenderLayout({ children }: { children: ReactNode }) {
  return <LenderRoot>{children}</LenderRoot>;
}
