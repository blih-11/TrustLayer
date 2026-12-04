import { Activity, ChevronRight, TrendingUp } from 'lucide-react';
import type { Space } from '@trustlayer/types';
import { Card } from './Card';

const content: Record<Space, { eyebrow: string; title: string; body: string; action: string }> = {
  health: {
    eyebrow: 'TrustLayer Healthcare',
    title: 'Need help with a hospital bill?',
    body: 'Pay part now and spread the rest. Same account, no new sign-up.',
    action: 'Open Healthcare',
  },
  credit: {
    eyebrow: 'TrustLayer Credit · Optional',
    title: 'Build your financial profile',
    body: 'See where your money comes in. Your health details are never shared.',
    action: 'Open Credit',
  },
};

/** Web version of the switch card: opens the other space under the same sign-in. */
export function SpaceSwitchCard({ to, href }: { to: Space; href: string }) {
  const c = content[to];
  const Icon = to === 'health' ? Activity : TrendingUp;
  return (
    <a
      href={href}
      className="block rounded-card focus-visible:outline-2 focus-visible:outline-focus-ring"
    >
      <Card className="flex items-center gap-3 p-4 transition hover:border-brand-accent">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-accent-subtle text-brand-accent">
          <Icon size={20} />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-accent">
            {c.eyebrow}
          </span>
          <span className="text-[15px] font-semibold text-text-primary">{c.title}</span>
          <span className="text-xs text-text-secondary">{c.body}</span>
          <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-brand-accent-subtle py-1 pl-2.5 pr-1.5 text-xs font-semibold text-brand-accent">
            {c.action}
            <ChevronRight size={14} />
          </span>
        </span>
      </Card>
    </a>
  );
}
