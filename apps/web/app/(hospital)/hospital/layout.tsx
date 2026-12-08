import type { ReactNode } from 'react';
import { HospitalRoot } from '../../../lib/hospital/Root';

export const metadata = {
  title: { default: 'Hospital portal', template: '%s · Hospital portal · TrustLayer' },
};

export default function HospitalLayout({ children }: { children: ReactNode }) {
  return <HospitalRoot>{children}</HospitalRoot>;
}
