'use client';
import { BarChart3, ClipboardCheck, Code, CreditCard, LayoutDashboard } from 'lucide-react';
import { Card, PortalShell, type NavItem } from '@trustlayer/ui-web';

const nav: NavItem[] = [
  { label: 'Dashboard', href: '/lender', Icon: LayoutDashboard },
  { label: 'Assessments', href: '/lender/assessments', Icon: ClipboardCheck },
  { label: 'Reports', href: '/lender/reports', Icon: BarChart3 },
  { label: 'API', href: '/lender/api', Icon: Code },
  { label: 'Billing', href: '/lender/billing', Icon: CreditCard },
];

/** Lender dashboard shell (Figma: Desktop design › LD1–LD12). Built in M4. */
export default function LenderDashboard() {
  return (
    <PortalShell
      product="Lender dashboard"
      nav={[{ items: nav }]}
      user={{ name: 'Sample Analyst', detail: 'Sample Lender' }}
      activeHref="/lender"
      title="Dashboard"
    >
      <Card>Borrower assessments, reports, API keys and billing arrive in M4.</Card>
    </PortalShell>
  );
}
