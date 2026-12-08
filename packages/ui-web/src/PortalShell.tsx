'use client';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { ChevronDown, ChevronsLeft, ChevronsRight, Menu, X, type LucideIcon } from 'lucide-react';
import { cn } from './cn';
import { Logo, LogoMark } from './Logo';
import { Avatar } from './Display';

export type NavItem = { label: string; href: string; Icon: LucideIcon; count?: number };
export type NavGroup = { title?: string; items: NavItem[] };
type LinkLike = ComponentType<{
  href: string;
  className?: string;
  children: ReactNode;
  'aria-current'?: 'page';
  onClick?: () => void;
  title?: string;
}>;

const DefaultLink: LinkLike = ({ children, ...p }) => <a {...p}>{children}</a>;

/**
 * Desktop-first portal frame used by the hospital, lender and admin portals:
 * collapsible sidebar with grouped nav, a top bar with title and breadcrumb, and the page.
 */
export function PortalShell({
  product,
  nav,
  activeHref,
  title,
  breadcrumb = [],
  user,
  topbar,
  children,
  Link = DefaultLink,
  footer,
}: {
  product: string;
  nav: NavGroup[];
  activeHref: string;
  title: string;
  breadcrumb?: string[];
  user: { name: string; detail: string };
  topbar?: ReactNode;
  children: ReactNode;
  Link?: LinkLike;
  footer?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('tl.sidebar') === 'collapsed');
    } catch {
      /* storage unavailable */
    }
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem('tl.sidebar', c ? 'open' : 'collapsed');
      } catch {
        /* storage unavailable */
      }
      return !c;
    });
  };
  const isActive = (href: string) =>
    activeHref === href || (href.split('/').length > 2 && activeHref.startsWith(href + '/'));

  const sidebar = (mini: boolean) => (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className={cn('flex flex-col gap-2', mini && 'items-center')}>
        {mini ? <LogoMark size={26} /> : <Logo />}
        {!mini && (
          <span className="self-start rounded bg-brand-accent-subtle px-2 py-0.5 text-[11px] font-semibold tracking-wide text-brand-accent uppercase">
            {product}
          </span>
        )}
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {nav.map((g, gi) => {
          const closed = g.title ? closedGroups.includes(g.title) : false;
          return (
            <div key={g.title ?? gi} className="flex flex-col gap-1">
              {g.title && !mini && (
                <button
                  type="button"
                  aria-expanded={!closed}
                  onClick={() =>
                    setClosedGroups((c) =>
                      closed ? c.filter((x) => x !== g.title) : [...c, g.title!],
                    )
                  }
                  className="flex items-center justify-between px-3 py-1 text-[11px] font-semibold tracking-wider text-text-muted uppercase"
                >
                  {g.title}
                  <ChevronDown size={14} className={cn('transition', closed && '-rotate-90')} />
                </button>
              )}
              {!closed &&
                g.items.map(({ label, href, Icon, count }) => {
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      title={mini ? label : undefined}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                        mini && 'justify-center px-0',
                        active
                          ? 'bg-brand-accent-subtle text-brand-accent'
                          : 'text-text-secondary hover:bg-background-secondary',
                      )}
                    >
                      {active && (
                        <span
                          className="absolute top-1.5 bottom-1.5 -left-4 w-1 rounded-r bg-brand-accent"
                          aria-hidden
                        />
                      )}
                      <Icon size={18} />
                      {!mini && <span className="flex-1">{label}</span>}
                      {!mini && count !== undefined && count > 0 && (
                        <span className="rounded-full bg-background-secondary px-2 text-xs text-text-secondary">
                          {count}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={toggle}
        className={cn(
          'hidden items-center gap-2 px-3 text-sm text-text-secondary hover:text-text-primary lg:flex',
          mini && 'justify-center px-0',
        )}
      >
        {mini ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        {!mini && 'Collapse'}
        <span className="sr-only">{mini ? 'Expand sidebar' : ''}</span>
      </button>
      <div
        className={cn(
          'flex items-center gap-3 border-t border-border-subtle pt-4',
          mini && 'justify-center',
        )}
      >
        <Avatar name={user.name} />
        {!mini && (
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-text-primary">{user.name}</p>
            <p className="truncate text-xs text-text-muted">{user.detail}</p>
          </div>
        )}
      </div>
      {!mini && footer}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background-primary text-text-primary">
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r border-border-subtle bg-surface-primary lg:block',
          collapsed ? 'w-20' : 'w-64',
        )}
      >
        {sidebar(collapsed)}
      </aside>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-brand-primary/40 lg:hidden"
          onClick={() => setOpen(false)}
        >
          <aside className="h-full w-72 bg-surface-primary" onClick={(e) => e.stopPropagation()}>
            {sidebar(false)}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-border-subtle bg-surface-primary/95 px-5 py-3 backdrop-blur lg:px-8">
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
            className="rounded-md p-1.5 hover:bg-background-secondary lg:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold tracking-tight">{title}</p>
            {breadcrumb.length > 0 && (
              <p className="truncate text-xs text-text-muted">{breadcrumb.join(' / ')}</p>
            )}
          </div>
          {topbar}
        </header>
        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 p-5 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Page heading row: title, subtitle and actions. */
export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
