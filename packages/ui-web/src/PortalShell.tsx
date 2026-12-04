import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';

export type NavItem = { label: string; href: string; Icon: LucideIcon };

/** Desktop-first portal frame: sidebar + top bar + content (hospital, lender, admin). */
export function PortalShell({
  product,
  nav,
  activeHref,
  title,
  children,
}: {
  product: string;
  nav: NavItem[];
  activeHref: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background-primary text-text-primary">
      <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-border-subtle bg-surface-primary p-5 md:flex">
        <div>
          <p className="text-lg font-bold tracking-tight">TrustLayer</p>
          <p className="text-xs font-medium text-text-muted">{product}</p>
        </div>
        <nav className="flex flex-col gap-1">
          {nav.map(({ label, href, Icon }) => (
            <a
              key={href}
              href={href}
              aria-current={href === activeHref ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                href === activeHref
                  ? 'bg-brand-accent-subtle text-brand-accent'
                  : 'text-text-secondary hover:bg-background-secondary',
              )}
            >
              <Icon size={18} />
              {label}
            </a>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-border-subtle bg-surface-primary px-8 py-5">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </header>
        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
