'use client';
import Link from 'next/link';
import { Lock, Smartphone } from 'lucide-react';
import { buttonClass } from '@trustlayer/ui-web';
import { useIdentity, useRequireSession } from './auth';
import { AppShell } from './AppShell';
import type { Product } from './ui';

/** WV10 A feature that needs full access. With full access, it points to the app, where it lives today. */
export function LockedPage({
  product,
  title,
  body,
  bullets,
}: {
  product: Product;
  title: string;
  body: string;
  bullets: string[];
}) {
  const ok = useRequireSession(product);
  const id = useIdentity(ok);
  const full = id.data?.access === 'full';
  return (
    <AppShell product={product} title={title}>
      <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 rounded-3xl border border-border-subtle bg-surface-primary px-6 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-accent-subtle text-brand-accent">
          {full ? <Smartphone size={26} /> : <Lock size={26} />}
        </span>
        <h1 className="text-2xl font-bold text-text-primary">
          {full ? `${title} is in the app` : `Verify to unlock ${title.toLowerCase()}`}
        </h1>
        <p className="text-text-secondary">
          {full
            ? 'You are verified. Open the TrustLayer app to use this today; it is coming to the web next.'
            : body}
        </p>
        <ul className="flex flex-col gap-2 text-left text-sm text-text-secondary">
          {bullets.map((b) => (
            <li key={b} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-accent" />
              {b}
            </li>
          ))}
        </ul>
        <Link
          href={full ? '/get-the-app' : `/${product}/verify`}
          className={buttonClass('primary')}
        >
          {full ? 'Get the app' : 'Verify my identity'}
        </Link>
        <Link href={`/${product}`} className={buttonClass('ghost')}>
          Back to dashboard
        </Link>
      </section>
    </AppShell>
  );
}
