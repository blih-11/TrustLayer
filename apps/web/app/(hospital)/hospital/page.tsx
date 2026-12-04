import { ClipboardList, LayoutDashboard, Receipt, Settings, Users } from 'lucide-react';
import { Card, PortalShell, type NavItem } from '@trustlayer/ui-web';

export const metadata = { title: 'Hospital portal' };

const nav: NavItem[] = [
  { label: 'Dashboard', href: '/hospital', Icon: LayoutDashboard },
  { label: 'Financing requests', href: '/hospital/requests', Icon: ClipboardList },
  { label: 'Settlements', href: '/hospital/settlements', Icon: Receipt },
  { label: 'Staff', href: '/hospital/staff', Icon: Users },
  { label: 'Settings', href: '/hospital/settings', Icon: Settings },
];

/** Hospital portal shell (Figma: Desktop design › HP1–HP14). Built in M3. */
export default function HospitalDashboard() {
  return (
    <PortalShell product="Hospital portal" nav={nav} activeHref="/hospital" title="Dashboard">
      <Card>Financing requests, settlements and reconciliation arrive in M3.</Card>
    </PortalShell>
  );
}
