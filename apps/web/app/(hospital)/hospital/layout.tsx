import type { ReactNode } from 'react';
import { HospitalProviders } from '../../../lib/hospital/session';
import { HospitalGuard } from '../../../lib/hospital/Guard';

export const metadata = {
  title: { default: 'Hospital portal', template: '%s · Hospital portal · TrustLayer' },
};

export default function HospitalLayout({ children }: { children: ReactNode }) {
  return (
    <HospitalProviders>
      <HospitalGuard>{children}</HospitalGuard>
    </HospitalProviders>
  );
}
