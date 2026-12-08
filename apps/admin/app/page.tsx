'use client';
import {
  Building2,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  Receipt,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Card, PortalShell, type NavItem } from '@trustlayer/ui-web';

const nav: NavItem[] = [
  { label: 'Overview', href: '/', Icon: LayoutDashboard },
  { label: 'Applications', href: '/applications', Icon: ClipboardList },
  { label: 'Hospitals', href: '/hospitals', Icon: Building2 },
  { label: 'Institutions', href: '/institutions', Icon: Landmark },
  { label: 'Settlements', href: '/settlements', Icon: Receipt },
  { label: 'Risk', href: '/risk', Icon: ShieldAlert },
  { label: 'Users', href: '/users', Icon: Users },
];

/** Internal operations console shell (Figma: Desktop design › AD0–AD12). Deployed separately. */
export default function AdminHome() {
  return (
    <PortalShell
      product="Internal operations"
      nav={[{ items: nav }]}
      user={{ name: 'Sample Operator', detail: 'TrustLayer operations' }}
      activeHref="/"
      title="Overview"
    >
      <Card>
        Hospital review and financing operations arrive in M3; risk and finance views follow.
      </Card>
    </PortalShell>
  );
}
