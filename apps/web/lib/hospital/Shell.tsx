'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Building2,
  ClipboardList,
  FileSignature,
  LayoutDashboard,
  Receipt,
  Users,
} from 'lucide-react';
import {
  canOpen,
  hospitalRoleLabel,
  type HospitalArea,
  type HospitalRole,
} from '@trustlayer/types';
import {
  AskPanel,
  NotificationsButton,
  PortalShell,
  Restricted,
  SearchBox,
  UserMenu,
  type NavGroup,
} from '@trustlayer/ui-web';
import { hospitalApi } from './api';
import { hq, useNotices, useRequests, useSettlements } from './hooks';
import { useHospitalSession, useMe } from './session';
import { needsPatient } from './status';

const roleProduct: Record<HospitalRole, string> = {
  administrator: 'Healthcare · Hospital',
  finance_officer: 'Healthcare · Finance',
  front_desk: 'Healthcare · Front desk',
  medical_staff: 'Healthcare · Medical',
};

function useNav(role: HospitalRole): NavGroup[] {
  const requests = useRequests(canOpen(role, 'requests'));
  const settlements = useSettlements(canOpen(role, 'settlements'));
  const reqCount = requests.data?.filter((r) =>
    [...needsPatient, 'more_information', 'draft'].includes(r.status),
  ).length;
  const stCount = settlements.data?.filter((s) => s.status !== 'settled').length;
  const main = [
    canOpen(role, 'dashboard') && {
      label: role === 'administrator' ? 'Dashboard' : 'Home',
      href: '/hospital',
      Icon: LayoutDashboard,
    },
    {
      label: 'Financing requests',
      href: '/hospital/requests',
      Icon: ClipboardList,
      count: reqCount,
    },
    canOpen(role, 'settlements') && {
      label: 'Settlement',
      href: '/hospital/settlements',
      Icon: Receipt,
      count: stCount,
    },
    canOpen(role, 'reports') && { label: 'Reports', href: '/hospital/reports', Icon: BarChart3 },
    role === 'finance_officer' && {
      label: 'Agreement',
      href: '/hospital/agreement',
      Icon: FileSignature,
    },
  ].filter(Boolean) as NavGroup['items'];
  if (role !== 'administrator') return [{ items: main }];
  return [
    { items: main },
    {
      title: 'Administration',
      items: [
        { label: 'Staff and branches', href: '/hospital/staff', Icon: Users },
        { label: 'Hospital profile', href: '/hospital/profile', Icon: Building2 },
        { label: 'Agreement', href: '/hospital/agreement', Icon: FileSignature },
      ],
    },
  ];
}

const prompts = [
  'Why is a request awaiting patient consent?',
  'When will a settlement arrive?',
  'What does "Awaiting financing agreement" mean?',
  'How do I fix a failed settlement?',
];

/** Portal frame for every signed-in hospital page. Shows HP17 when the role can't open `area`. */
export function HospitalShell({
  area,
  title,
  breadcrumb,
  children,
}: {
  area: HospitalArea;
  title: string;
  breadcrumb: string[];
  children: ReactNode;
}) {
  const { staff, hospital } = useMe();
  const pathname = usePathname();
  const nav = useNav(staff.role);
  const { signOut } = useHospitalSession();
  const allowed = canOpen(staff.role, area);
  const router = useRouter();
  const qc = useQueryClient();
  const notices = useNotices();
  const read = useMutation({
    mutationFn: hospitalApi.readNotices,
    onSuccess: () => qc.invalidateQueries({ queryKey: hq.notices }),
  });
  return (
    <PortalShell
      product={roleProduct[staff.role]}
      nav={nav}
      activeHref={pathname}
      title={allowed ? title : 'Access restricted'}
      breadcrumb={[hospital.name, ...(allowed ? breadcrumb : [])]}
      user={{ name: staff.name, detail: hospital.name }}
      Link={Link}
      topbar={
        <div className="flex items-center gap-3">
          <SearchBox
            placeholder="Search reference"
            onSearch={(q) => router.push(`/hospital/requests?q=${encodeURIComponent(q)}`)}
          />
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
        <Restricted
          role={hospitalRoleLabel[staff.role]}
          homeHref={staff.role === 'medical_staff' ? '/hospital/requests' : '/hospital'}
          Link={Link}
        />
      )}
      {staff.role !== 'medical_staff' && (
        <AskPanel
          subtitle="AI assistant · request status only"
          heading="Ask about your financing requests"
          intro="I explain request status, settlements and next steps. Financial assessment details are never shown to hospitals."
          prompts={prompts}
          footnote="AI-generated · Not advice. Status only, never assessment details."
          ask={hospitalApi.ask}
        />
      )}
    </PortalShell>
  );
}
