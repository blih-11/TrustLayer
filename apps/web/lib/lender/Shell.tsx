'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardCheck,
  Code,
  CreditCard,
  FileText,
  LayoutDashboard,
  ListTree,
  Settings,
  Users,
} from 'lucide-react';
import { lenderCan, lenderRoleLabel, type LenderArea, type LenderRole } from '@trustlayer/types';
import {
  AskPanel,
  NotificationsButton,
  PortalShell,
  Restricted,
  SearchBox,
  UserMenu,
  type NavGroup,
} from '@trustlayer/ui-web';
import { lenderApi } from './api';
import { lq, useAssessments, useNotices } from './hooks';
import { useLenderSession, useMe } from './session';

const roleDetail: Record<LenderRole, string> = {
  administrator: 'Institutional administrator',
  credit_analyst: 'Credit analyst',
  api_administrator: 'API administrator',
};
export const homeFor = (role: LenderRole) =>
  role === 'administrator'
    ? '/lender'
    : role === 'credit_analyst'
      ? '/lender/assessments'
      : '/lender/api';

function useNav(role: LenderRole): NavGroup[] {
  const assessments = useAssessments(lenderCan(role, 'assessments'));
  const awaiting = assessments.data?.filter((a) => a.status === 'awaiting_consent').length;
  const groups: NavGroup[] = [
    {
      items: [
        lenderCan(role, 'dashboard') && {
          label: 'Dashboard',
          href: '/lender',
          Icon: LayoutDashboard,
        },
        lenderCan(role, 'assessments') && {
          label: 'Borrower assessment',
          href: '/lender/assessments',
          Icon: ClipboardCheck,
          count: awaiting,
        },
        lenderCan(role, 'reports') && {
          label: 'Assessment reports',
          href: '/lender/reports',
          Icon: FileText,
        },
      ].filter(Boolean) as NavGroup['items'],
    },
  ];
  if (lenderCan(role, 'api'))
    groups.push({
      title: 'Integration',
      items: [
        { label: 'API management', href: '/lender/api', Icon: Code },
        { label: 'Request logs', href: '/lender/api/logs', Icon: ListTree },
      ],
    });
  if (lenderCan(role, 'billing'))
    groups.push({
      title: 'Account',
      items: [
        { label: 'Billing and usage', href: '/lender/billing', Icon: CreditCard },
        { label: 'Team and roles', href: '/lender/team', Icon: Users },
        { label: 'Settings', href: '/lender/settings', Icon: Settings },
      ],
    });
  return groups.filter((g) => g.items.length);
}

const prompts = {
  general: [
    'Does TrustLayer approve or decline borrowers?',
    'What does assessment confidence mean?',
    'What happens when a borrower declines consent?',
    'Why is my webhook failing?',
  ],
  report: [
    'Why is income stability 70%?',
    'What does assessment confidence mean?',
    'Should I approve this borrower?',
  ],
};

/** Portal frame for every signed-in lender page. Shows the restricted page when the role can't open `area`. */
export function LenderShell({
  area,
  title,
  breadcrumb,
  children,
  reference,
  ask,
}: {
  area: LenderArea;
  title: string;
  breadcrumb: string[];
  children: ReactNode;
  /** Report reference that Ask answers about. */
  reference?: string;
  ask?: { open: boolean; onOpenChange: (v: boolean) => void };
}) {
  const { staff } = useMe();
  const { signOut } = useLenderSession();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const nav = useNav(staff.role);
  const notices = useNotices();
  const read = useMutation({
    mutationFn: lenderApi.readNotices,
    onSuccess: () => qc.invalidateQueries({ queryKey: lq.notices }),
  });
  const allowed = lenderCan(staff.role, area);
  return (
    <PortalShell
      product="Credit · Lender"
      nav={nav}
      activeHref={pathname}
      title={allowed ? title : 'Access restricted'}
      breadcrumb={['Credit', ...(allowed ? breadcrumb : [])]}
      user={{ name: staff.name, detail: roleDetail[staff.role] }}
      Link={Link}
      topbar={
        <div className="flex items-center gap-3">
          {lenderCan(staff.role, 'assessments') && (
            <SearchBox
              placeholder="Search assessments"
              onSearch={(q) => router.push(`/lender/assessments?q=${encodeURIComponent(q)}`)}
            />
          )}
          <NotificationsButton
            notices={notices.data}
            onReadAll={() => read.mutate()}
            reading={read.isPending}
            Link={Link}
          />
          <UserMenu name={staff.name} onSignOut={signOut} />
        </div>
      }
    >
      {allowed ? (
        children
      ) : (
        <Restricted role={lenderRoleLabel[staff.role]} homeHref={homeFor(staff.role)} Link={Link} />
      )}
      <AskPanel
        subtitle={
          reference ? `AI assistant · about ${reference}` : 'AI assistant · consented data only'
        }
        heading={reference ? `Ask about ${reference}` : 'Ask about assessments and the API'}
        intro="I explain reports, consent and integration. TrustLayer provides evidence; the lending decision stays with your institution."
        prompts={reference ? prompts.report : prompts.general}
        footnote="AI-generated · Not advice. TrustLayer does not make lending decisions."
        ask={(q) => lenderApi.ask(q, reference)}
        open={ask?.open}
        onOpenChange={ask?.onOpenChange}
      />
    </PortalShell>
  );
}
