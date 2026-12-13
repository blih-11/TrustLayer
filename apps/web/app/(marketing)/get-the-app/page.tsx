import type { Metadata } from 'next';
import Link from 'next/link';
import { HeartPulse, LineChart, Smartphone } from 'lucide-react';

export const metadata: Metadata = {
  title: { absolute: 'Get the app · TrustLayer Africa' },
  description: 'Download TrustLayer Healthcare and TrustLayer Credit on iOS and Android.',
};

// Store links. Set these in the environment once the apps are live in the stores.
const STORES = {
  ios: process.env.NEXT_PUBLIC_APP_STORE_URL ?? '',
  android: process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? '',
};

function StoreButton({ href, top, label }: { href: string; top: string; label: string }) {
  const body = (
    <>
      <Smartphone size={22} />
      <span className="text-left leading-tight">
        <span className="block text-[10px] uppercase tracking-wide text-white/70">{top}</span>
        <span className="block text-base font-semibold">{label}</span>
      </span>
    </>
  );
  const cls =
    'flex min-w-[190px] items-center gap-3 rounded-2xl border border-white/15 bg-[#060c1a] px-5 py-3 text-white';
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:border-[#6cc8bc]`}>
      {body}
    </a>
  ) : (
    <span className={`${cls} cursor-not-allowed opacity-60`} aria-disabled title="Coming soon">
      {body}
    </span>
  );
}

const APPS = [
  {
    id: 'healthcare',
    icon: HeartPulse,
    name: 'TrustLayer Healthcare',
    blurb:
      'Request treatment financing at a participating hospital, see your offer before you accept, and track your payment plan.',
  },
  {
    id: 'credit',
    icon: LineChart,
    name: 'TrustLayer Credit',
    blurb:
      'Build one verified financial identity, see what shapes it, and share it with lenders only when you say so.',
  },
];

export default function GetTheAppPage() {
  const live = Boolean(STORES.ios || STORES.android);
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#060c1a_0%,#0b2132_55%,#f8fafb_100%)] px-5 pt-6 pb-20 sm:px-8">
      <div className="mx-auto max-w-[1000px]">
        <Link href="/" className="text-sm font-semibold text-white">
          ← TrustLayer Africa
        </Link>
        <h1 className="mt-14 text-4xl font-bold tracking-tight text-white sm:text-5xl">Get the app</h1>
        <p className="mt-4 max-w-[560px] text-[#c6d3de]">
          Healthcare and Credit share one secure sign-in, so you can move between them without
          signing in again.
          {!live && ' The apps are on their way to the App Store and Google Play.'}
        </p>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {APPS.map(({ id, icon: Icon, name, blurb }) => (
            <section
              key={id}
              id={id}
              className="scroll-mt-8 rounded-[28px] bg-white p-8 shadow-xl target:ring-4 target:ring-[#6cc8bc]"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-[#0f8f80]">
                <Icon size={22} />
              </span>
              <h2 className="mt-5 text-2xl font-bold text-[#0a1327]">{name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4a5a72]">{blurb}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <StoreButton href={STORES.ios} top="Download on the" label="App Store" />
                <StoreButton href={STORES.android} top="Get it on" label="Google Play" />
              </div>
              {!live && <p className="mt-3 text-xs text-[#667085]">Coming soon</p>}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
