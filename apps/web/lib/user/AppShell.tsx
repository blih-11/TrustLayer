'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Bot,
  ChartColumn,
  FileText,
  Fingerprint,
  HeartPulse,
  Hospital,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { buttonClass, cn } from '@trustlayer/ui-web';
import { api } from './api';
import { signOut, useIdentity, useRequireSession } from './auth';
import { Logo, type Product } from './ui';

type Item = { label: string; href: string; icon: LucideIcon; locked?: boolean };

const NAV: Record<Product, { main: Item[]; control: Item[]; tag: string }> = {
  credit: {
    tag: 'CREDIT · INDIVIDUAL',
    main: [
      { label: 'Dashboard', href: '/credit', icon: LayoutDashboard },
      { label: 'Financial identity', href: '/credit/identity', icon: Fingerprint, locked: true },
      { label: 'Data and documents', href: '/credit/sign-up/data', icon: FileText },
      { label: 'Analysis', href: '/credit/analysis', icon: ChartColumn, locked: true },
    ],
    control: [
      { label: 'Consent and permissions', href: '/credit/sign-up/permissions', icon: ShieldCheck },
      { label: 'Corrections and reviews', href: '/get-the-app', icon: Wrench },
      { label: 'Notifications', href: '/get-the-app', icon: Bell },
      { label: 'Security and settings', href: '/get-the-app', icon: Settings },
    ],
  },
  health: {
    tag: 'HEALTHCARE · PATIENT',
    main: [
      { label: 'Dashboard', href: '/health', icon: LayoutDashboard },
      { label: 'Hospitals', href: '/health/hospitals', icon: Hospital },
      { label: 'My financing', href: '/health/financing', icon: Wallet, locked: true },
    ],
    control: [
      { label: 'Consent and permissions', href: '/get-the-app', icon: ShieldCheck },
      { label: 'Notifications', href: '/get-the-app', icon: Bell },
      { label: 'Security and settings', href: '/get-the-app', icon: Settings },
    ],
  },
};

/** WV9 / WHV9 signed-in layout: sidebar, top bar, page. */
export function AppShell({
  product,
  title,
  crumb,
  children,
}: {
  product: Product;
  title: string;
  crumb?: string;
  children: ReactNode;
}) {
  const ok = useRequireSession(product);
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const id = useIdentity(ok);
  const profile = useQuery({ queryKey: ['profile'], queryFn: api.me.getProfile, enabled: ok });
  const full = id.data?.access === 'full';
  const done = [
    true,
    (profile.data?.firstName ?? '') !== '',
    id.data?.nin === 'verified',
    full,
  ].filter(Boolean).length;
  const pct = Math.round((done / 4) * 100);
  const initials =
    `${profile.data?.firstName?.[0] ?? ''}${profile.data?.lastName?.[0] ?? ''}`.trim() || 'TL';
  const nav = NAV[product];

  if (!ok) return <div className="min-h-screen bg-background-primary" />;

  const link = (it: Item) => {
    const active = path === it.href;
    const locked = it.locked && !full;
    return (
      <Link
        key={it.label}
        href={it.href}
        onClick={() => setOpen(false)}
        className={cn(
          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
          active ? 'bg-white/10 text-white' : 'text-[#96a9c6] hover:bg-white/5 hover:text-white',
        )}
      >
        <it.icon size={17} />
        <span className="flex-1">{it.label}</span>
        {locked && (
          <span className="size-1.5 rounded-full bg-[#f5b544]" aria-label="Needs verification" />
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-background-primary lg:grid lg:grid-cols-[260px_1fr]">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col gap-6 bg-[#060c1a] px-4 py-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/" className="flex items-center gap-2.5 text-white">
            <Logo />
            <span className="text-lg font-semibold">Trustlayer</span>
          </Link>
          <button
            type="button"
            className="text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>
        <p className="px-3 text-[11px] font-semibold tracking-wider text-[#6cc8bc]">{nav.tag}</p>
        <nav className="flex flex-col gap-1">{nav.main.map(link)}</nav>
        <div className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#5d7090]">
            CONTROL
          </p>
          {nav.control.map(link)}
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <Link
            href={product === 'credit' ? '/health' : '/credit'}
            className="flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-sm text-[#c6d3de] hover:bg-white/5"
          >
            {product === 'credit' ? <HeartPulse size={17} /> : <Wallet size={17} />}
            Switch to {product === 'credit' ? 'Healthcare' : 'Credit'}
          </Link>
          <div className="rounded-xl bg-white/5 p-3">
            <div className="flex justify-between text-xs text-[#c6d3de]">
              <span>Profile completeness</span>
              <span className="font-semibold text-white">{pct}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#2fc9b7]" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut(product)}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-[#96a9c6] hover:text-white"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />
      )}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-4 border-b border-border-subtle bg-surface-primary/95 px-5 py-3 backdrop-blur sm:px-8">
          <button
            type="button"
            className="lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold text-text-primary">{title}</p>
            <p className="truncate text-xs text-text-muted">
              {product === 'credit' ? 'Credit' : 'Healthcare'} / {crumb ?? title}
            </p>
          </div>
          <label className="hidden items-center gap-2 rounded-xl border border-border-default bg-background-primary px-3 py-2 text-sm text-text-muted md:flex">
            <Search size={15} />
            <input placeholder="Search" className="w-44 bg-transparent outline-none" />
          </label>
          <Link href="/get-the-app" aria-label="Notifications" className="text-text-secondary">
            <Bell size={19} />
          </Link>
          <span className="flex size-9 items-center justify-center rounded-full bg-brand-accent text-sm font-semibold text-text-on-accent">
            {initials.toUpperCase()}
          </span>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8">
          {children}
        </main>
        <Link
          href="/get-the-app"
          className={cn(
            buttonClass('primary'),
            'fixed right-6 bottom-6 z-20 gap-2 rounded-full shadow-lg',
          )}
        >
          <Bot size={17} /> Ask TrustLayer
        </Link>
      </div>
    </div>
  );
}

/** Amber banner shown while the user has basic access only. */
export function VerifyBanner({ product, text }: { product: Product; text: string }) {
  const ok = useRequireSession(product);
  const id = useIdentity(ok);
  if (!id.data || id.data.access === 'full') return null;
  const review = id.data.access === 'in_review';
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#f5b544]/40 bg-[#fff7e6] p-5 sm:flex-row sm:items-center">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f5b544]/20 text-[#b7791f]">
        <ShieldCheck size={20} />
      </span>
      <div className="flex-1">
        <p className="font-semibold text-[#5c3d0a]">
          {review ? 'We are checking your details' : 'You have basic access'}
        </p>
        <p className="text-sm text-[#7a5414]">
          {review
            ? 'A person is reviewing your NIN and BVN. This usually takes under 24 hours.'
            : text}
        </p>
      </div>
      {!review && (
        <Link href={`/${product}/verify`} className={buttonClass('primary')}>
          Verify identity
        </Link>
      )}
    </div>
  );
}

/** A card that is greyed out until the user verifies. */
export function LockedCard({
  product,
  icon: Icon,
  title,
  body,
  href,
  action,
}: {
  product: Product;
  icon: LucideIcon;
  title: string;
  body: string;
  href: string;
  action: string;
}) {
  const ok = useRequireSession(product);
  const id = useIdentity(ok);
  const full = id.data?.access === 'full';
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-primary p-5">
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-accent-subtle text-brand-accent">
          <Icon size={18} />
        </span>
        {!full && (
          <span className="flex items-center gap-1 rounded-full bg-background-secondary px-2.5 py-1 text-[11px] font-semibold text-text-muted">
            Locked
          </span>
        )}
      </div>
      <div className={cn(!full && 'opacity-70')}>
        <p className="font-semibold text-text-primary">{title}</p>
        <p className="mt-1 text-sm text-text-secondary">{body}</p>
      </div>
      <Link
        href={full ? href : `/${product}/verify`}
        className={cn(buttonClass(full ? 'secondary' : 'outline', 'sm'), 'mt-auto self-start')}
      >
        {full ? action : 'Verify to unlock'}
      </Link>
    </div>
  );
}
