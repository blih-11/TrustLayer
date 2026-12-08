'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  ClipboardList,
  FileSignature,
  Gem,
  LayoutDashboard,
  Lock,
  LogOut,
  Receipt,
  Search,
  SendHorizontal,
  BarChart3,
  Users,
} from 'lucide-react';
import {
  canOpen,
  hospitalRoleLabel,
  type AskAnswer,
  type HospitalArea,
  type HospitalRole,
} from '@trustlayer/types';
import {
  Avatar,
  Button,
  ButtonLink,
  Drawer,
  EmptyState,
  PortalShell,
  type NavGroup,
} from '@trustlayer/ui-web';
import { ago } from '../format';
import { errorMessage, hospitalApi } from './api';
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

/** HP17 Access restricted */
function Restricted({ role }: { role: HospitalRole }) {
  return (
    <div className="rounded-card border border-border-subtle bg-surface-primary">
      <EmptyState
        Icon={Lock}
        title="You don't have access to this page"
        body={`Your role (${hospitalRoleLabel[role]}) can't open this area. Ask your hospital administrator if you need access.`}
      >
        <ButtonLink
          href={role === 'medical_staff' ? '/hospital/requests' : '/hospital'}
          variant="outline"
        >
          Go to your home page
        </ButtonLink>
      </EmptyState>
    </div>
  );
}

function SearchBox() {
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <form
      role="search"
      className="relative hidden md:block"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/hospital/requests?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <Search
        size={16}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
      />
      <input
        aria-label="Search reference"
        placeholder="Search reference"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-64 rounded-lg border border-transparent bg-background-secondary py-2 pr-3 pl-9 text-sm outline-none focus:border-focus-ring focus:bg-surface-primary"
      />
    </form>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const notices = useNotices();
  const qc = useQueryClient();
  const read = useMutation({
    mutationFn: hospitalApi.readNotices,
    onSuccess: () => qc.invalidateQueries({ queryKey: hq.notices }),
  });
  const unread = notices.data?.filter((n) => n.unread).length ?? 0;
  return (
    <>
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => setOpen(true)}
        className="relative rounded-lg border border-border-default p-2 hover:bg-background-secondary"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 size-2 rounded-full bg-status-danger" />
        )}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={<p className="font-semibold">Notifications</p>}
      >
        <div className="flex items-center justify-between px-5 pt-3">
          <p className="text-xs text-text-muted">{unread ? `${unread} unread` : 'All read'}</p>
          {unread > 0 && (
            <Button variant="link" size="sm" loading={read.isPending} onClick={() => read.mutate()}>
              Mark all as read
            </Button>
          )}
        </div>
        <ul className="flex flex-col p-3">
          {(notices.data ?? []).map((n) => (
            <li key={n.id}>
              <Link
                href={n.href ?? '#'}
                onClick={() => setOpen(false)}
                className="flex gap-3 rounded-lg p-3 hover:bg-background-secondary"
              >
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${n.unread ? 'bg-brand-accent' : 'bg-transparent'}`}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-text-primary">{n.title}</span>
                  <span className="block text-sm text-text-secondary">{n.body}</span>
                  <span className="block text-xs text-text-muted">{ago(n.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
          {notices.data?.length === 0 && (
            <EmptyState
              Icon={Bell}
              title="No notifications"
              body="Request and settlement updates show here."
            />
          )}
        </ul>
      </Drawer>
    </>
  );
}

function UserMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen(!open)}
        className="rounded-full"
      >
        <Avatar name={name} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-48 rounded-xl border border-border-subtle bg-surface-primary p-1 shadow-dropdown"
        >
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-background-secondary"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

const prompts = [
  'Why is a request awaiting patient consent?',
  'When will a settlement arrive?',
  'What does "Awaiting financing agreement" mean?',
  'How do I fix a failed settlement?',
];

/** HP6-ask / HP9-ask: TrustLayer Ask, limited to request status and settlements. */
function Ask() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [thread, setThread] = useState<Array<{ q: string; a?: AskAnswer; error?: string }>>([]);
  const ask = useMutation({
    mutationFn: hospitalApi.ask,
    onSuccess: (a, question) =>
      setThread((t) => t.map((x) => (x.q === question && !x.a ? { ...x, a } : x))),
    onError: (e, question) =>
      setThread((t) =>
        t.map((x) => (x.q === question && !x.a ? { ...x, error: errorMessage(e) } : x)),
      ),
  });
  const send = (text: string) => {
    const v = text.trim();
    if (!v || ask.isPending) return;
    setThread((t) => [...t, { q: v }]);
    setQ('');
    ask.mutate(v);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-6 bottom-6 z-30 flex items-center gap-2 rounded-full border border-brand-accent/40 bg-[#0b1b2e] px-5 py-3 text-sm font-semibold text-white shadow-modal hover:brightness-125"
      >
        <Gem size={18} className="text-[#5eead4]" /> Ask TrustLayer
      </button>
      <Drawer
        dark
        open={open}
        onClose={() => setOpen(false)}
        title={
          <div className="flex items-center gap-3">
            <Gem size={22} className="text-[#5eead4]" />
            <div>
              <p className="font-semibold">TrustLayer Ask</p>
              <p className="text-xs text-white/60">AI assistant · request status only</p>
            </div>
          </div>
        }
      >
        <div className="flex flex-1 flex-col gap-4 p-5">
          {thread.length === 0 ? (
            <>
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <Gem size={44} className="text-[#5eead4]" />
                <p className="text-lg font-semibold">Ask about your financing requests</p>
                <p className="text-sm text-white/70">
                  I explain request status, settlements and next steps. Financial assessment details
                  are never shown to hospitals.
                </p>
              </div>
              <p className="text-xs font-semibold tracking-wider text-[#5eead4] uppercase">
                Try asking
              </p>
              {prompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => send(p)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm hover:bg-white/10"
                >
                  {p}
                </button>
              ))}
            </>
          ) : (
            thread.map((m, i) => (
              <div key={i} className="flex flex-col gap-2">
                <p className="self-end rounded-xl bg-[#0f766e] px-4 py-2 text-sm">{m.q}</p>
                {m.a ? (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
                    <p>{m.a.text}</p>
                    {m.a.sources.length > 0 && (
                      <p className="mt-2 text-xs text-white/50">{`Sources: ${m.a.sources.join(', ')}`}</p>
                    )}
                  </div>
                ) : m.error ? (
                  <p className="text-sm text-red-300">{m.error}</p>
                ) : (
                  <p className="text-sm text-white/60">Thinking…</p>
                )}
              </div>
            ))
          )}
        </div>
        <form
          className="sticky bottom-0 flex flex-col gap-2 bg-[#0b1b2e] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send(q);
          }}
        >
          <div className="flex items-center gap-2 rounded-full border border-[#5eead4]/40 bg-white/5 py-1.5 pr-1.5 pl-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Ask TrustLayer"
              placeholder="Ask TrustLayer…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/40"
            />
            <button
              type="submit"
              aria-label="Send"
              className="rounded-full bg-[#14b8a6] p-2 text-[#0b1b2e]"
            >
              <SendHorizontal size={16} />
            </button>
          </div>
          <p className="text-center text-[11px] text-white/50">
            AI-generated · Not advice. Status only, never assessment details.
          </p>
        </form>
      </Drawer>
    </>
  );
}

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
          <SearchBox />
          <Notifications />
          <UserMenu name={staff.name} onSignOut={signOut} />
        </div>
      }
    >
      {allowed ? children : <Restricted role={staff.role} />}
      {staff.role !== 'medical_staff' && <Ask />}
    </PortalShell>
  );
}
