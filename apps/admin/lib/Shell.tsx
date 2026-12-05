'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Building2,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { adminCan, adminRoleLabel, type AdminArea, type AdminRole } from '@trustlayer/types';
import {
  NotificationsButton,
  PortalShell,
  Restricted,
  SearchBox,
  UserMenu,
  type NavGroup,
} from '@trustlayer/ui-web';
import { adminApi } from './api';
import { aq, useNotices, useOverview } from './hooks';
import { useAdminSession, useMe } from './session';

function useNav(role: AdminRole): NavGroup[] {
  const o = useOverview();
  const hospitals = useQuery({
    queryKey: aq.hospitals,
    queryFn: adminApi.hospitals.list,
    enabled: adminCan(role, 'hospitals'),
  });
  const c = o.data?.counts;
  const item = (
    area: AdminArea,
    label: string,
    href: string,
    Icon: NavGroup['items'][number]['Icon'],
    count?: number,
  ) => (adminCan(role, area) ? [{ label, href, Icon, count }] : []);
  const groups: NavGroup[] = [
    { items: item('overview', 'Overview', '/', LayoutDashboard) },
    {
      title: 'Operations',
      items: [
        ...item('users', 'Users', '/users', Users),
        ...item(
          'hospitals',
          'Hospitals',
          '/hospitals',
          Building2,
          hospitals.data?.filter((h) => h.status === 'pending_review').length,
        ),
        ...item(
          'institutions',
          'Institutions',
          '/institutions',
          Landmark,
          c?.institutionApplications,
        ),
        ...item(
          'applications',
          'Applications',
          '/applications',
          ClipboardList,
          c ? c.applicationsToReview + c.escalated : undefined,
        ),
        ...item(
          'settlements',
          'Settlements',
          '/settlements',
          Receipt,
          c ? c.settlementsToApprove + c.failedSettlements : undefined,
        ),
        ...item('repayments', 'Repayments', '/repayments', ArrowLeftRight, c?.overdueAccounts),
      ],
    },
    {
      title: 'Finance and risk',
      items: [
        ...item('risk', 'Risk management', '/risk', ShieldAlert),
        ...item('finance', 'Finance and accounting', '/finance', TrendingUp),
      ],
    },
    {
      title: 'Governance',
      items: [
        ...item('audit', 'Audit and compliance', '/audit', ShieldCheck),
        ...item('settings', 'Settings', '/settings', Settings),
      ],
    },
  ];
  return groups.filter((g) => g.items.length);
}

/** Console frame for every signed-in admin page. Shows the restricted page when the role can't open `area`. */
export function AdminShell({
  area,
  title,
  breadcrumb,
  children,
}: {
  area: AdminArea;
  title: string;
  breadcrumb: string[];
  children: ReactNode;
}) {
  const { staff } = useMe();
  const { signOut } = useAdminSession();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const nav = useNav(staff.role);
  const notices = useNotices();
  const read = useMutation({
    mutationFn: adminApi.readNotices,
    onSuccess: () => qc.invalidateQueries({ queryKey: aq.notices }),
  });
  const allowed = adminCan(staff.role, area);
  return (
    <PortalShell
      product="Internal admin"
      nav={nav}
      activeHref={pathname}
      title={allowed ? title : 'Access restricted'}
      breadcrumb={['Operations', ...(allowed ? breadcrumb : [])]}
      user={{ name: staff.name, detail: adminRoleLabel[staff.role] }}
      Link={Link}
      topbar={
        <div className="flex items-center gap-3">
          <SearchBox
            placeholder="Search users, cases, references"
            onSearch={(q) => {
              const v = q.trim().toUpperCase();
              if (v.startsWith('HF-')) router.push(`/applications?q=${encodeURIComponent(v)}`);
              else if (v.startsWith('TX-')) router.push(`/settlements?q=${encodeURIComponent(v)}`);
              else router.push(`/users?q=${encodeURIComponent(q)}`);
            }}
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
        <Restricted role={adminRoleLabel[staff.role]} homeHref="/" Link={Link} />
      )}
    </PortalShell>
  );
}
