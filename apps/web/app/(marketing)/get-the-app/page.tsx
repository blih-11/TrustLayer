import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import {
  Building2,
  ChevronRight,
  FileText,
  Lock,
  ShieldCheck,
  Eye,
  ClipboardCheck,
  Smartphone,
} from 'lucide-react';
import { LogoMark } from '@trustlayer/ui-web';
import { CreditHomeScreen, HealthHomeScreen, OfferScreen, Phone } from '../Phones';
import { Layer, Stage3D } from '../Stage3D';
import { APPS, storeLinks, toAppId } from './apps';
import { Qr } from './Qr';
import { Faq } from './Faq';

export const metadata: Metadata = {
  title: { absolute: 'Get the app · TrustLayer Africa' },
  description:
    'Download TrustLayer Healthcare or TrustLayer Credit on the App Store or Google Play.',
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const COPY = {
  health: {
    eyebrow: 'Download TrustLayer Healthcare',
    title: ['Pay for your treatment', 'over time'],
    body: 'TrustLayer Healthcare lets you pay part of your bill now and the rest in instalments. Your hospital is paid the approved balance, and you repay TrustLayer over an agreed period. You see every term before you accept.',
    steps: [
      [Smartphone, 'Download the app', 'Get TrustLayer Healthcare for your phone.'],
      [FileText, 'Open your request', 'Your hospital’s request is waiting for you in the app.'],
      [
        Eye,
        'Give permission',
        'You choose what to share. We check what you can comfortably repay.',
      ],
      [ClipboardCheck, 'Review your offer', 'See every term. Accept only if it works for you.'],
    ],
    aboutEyebrow: 'About TrustLayer Healthcare',
    aboutTitle: 'Financing built around you',
    about:
      'We assess what you can comfortably repay for this request only, using only what you choose to share. Your medical details are never used to judge your credit. Not every request is approved, and you are always told clearly.',
    points: [
      'We never ask for your PIN, password or one-time code by message or call. Only apply through this link or the app.',
      'Your hospital sees only the status of your request, not your income or accounts.',
      'You can withdraw your permission at any time in the app.',
    ],
    badge: ['4 steps', 'to your payment plan'],
  },
  credit: {
    eyebrow: 'Download TrustLayer Credit',
    title: ['Your financial identity,', 'in your hands'],
    body: 'TrustLayer Credit builds one verified financial profile you control. See what shapes it, ask for corrections, and share it with a lender only when you say so.',
    steps: [
      [Smartphone, 'Download the app', 'Get TrustLayer Credit for your phone.'],
      [ShieldCheck, 'Verify once', 'Confirm your identity one time and reuse it.'],
      [Eye, 'Connect accounts', 'Choose which accounts to connect, read-only.'],
      [ClipboardCheck, 'See your profile', 'Every factor and the evidence behind it.'],
    ],
    aboutEyebrow: 'About TrustLayer Credit',
    aboutTitle: 'A profile you control',
    about:
      'Your profile is built only from what you choose to connect. Lenders see it only with your permission, for one request at a time, and every result lists its reasons.',
    points: [
      'We never ask for your PIN, password or one-time code by message or call.',
      'Lenders see your profile only when you give permission.',
      'You can withdraw your permission at any time in the app.',
    ],
    badge: ['1 identity', 'reused with your consent'],
  },
} as const;

function StoreButton({ href, top, label }: { href: string; top: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-[150px] flex-col items-center justify-center rounded-xl border border-white/80 bg-black px-5 py-2 text-white transition hover:bg-[#101c35]"
    >
      <span className="text-[10px] leading-none">{top}</span>
      <span className="mt-1 text-xl leading-none font-semibold">{label}</span>
    </a>
  );
}

export default async function GetTheApp({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const app = toAppId(one(sp.app));
  const hospital = one(sp.hospital);
  const ref = one(sp.ref);
  const c = COPY[app];
  const links = storeLinks(app);
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host') ?? 'trustlayer.africa'}`;
  const qr = `${origin}/get-the-app/open?app=${app}`;
  const webHref =
    app === 'credit'
      ? '/credit/sign-up'
      : ref
        ? `/health/start?ref=${encodeURIComponent(ref)}`
        : '/health/sign-in';
  const openHref = `${APPS[app].scheme}://${ref ? `request/${encodeURIComponent(ref)}` : ''}`;

  return (
    <div className="bg-[#f8fafb] text-[#0a1327]">
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#060c1a_0%,#0b2132_60%,#2f5a66_88%,#cfe2e4_100%)] pb-16 text-white">
        <header className="relative z-10 mx-auto flex max-w-[1264px] items-center justify-between gap-4 px-6 pt-6 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Trustlayer Africa home">
            <LogoMark size={34} inverse />
            <span className="leading-none">
              <span className="block text-2xl font-bold tracking-tight">Trustlayer</span>
              <span className="block pl-0.5 text-[10px] font-medium tracking-[0.3em] text-[#96a9c6]">
                AFRICA
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-5 text-[13px]">
            <Link href="/#faq" className="hidden font-medium sm:inline">
              Help
            </Link>
            <span className="flex items-center gap-2 rounded-full border border-white/25 px-3 py-1.5 text-xs">
              <Lock size={13} /> Secure link
            </span>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1264px] items-center gap-12 px-6 pt-12 sm:px-8 lg:grid-cols-[minmax(0,600px)_1fr] lg:pt-16">
          <div className="flex flex-col items-start gap-6">
            <span className="rounded-full border border-[#2fc9b7]/40 bg-[#2fc9b7]/12 px-3 py-1 text-[11px] font-medium tracking-wider text-[#6cc8bc] uppercase">
              {hospital ? 'A secure link from your hospital' : c.eyebrow}
            </span>
            {hospital && (
              <div className="flex w-full items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#6cc8bc] text-[#0a1327]">
                  <Building2 size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{hospital}</span>
                  <span className="block text-xs text-[#b6c6d3]">
                    has started a financing request for you
                  </span>
                </span>
                {ref && (
                  <span className="hidden rounded-lg bg-black/30 px-3 py-1.5 font-mono text-xs text-[#dbe6ee] sm:inline">
                    Ref {ref}
                  </span>
                )}
              </div>
            )}
            <h1 className="text-[40px] leading-[1.05] font-bold tracking-tight sm:text-5xl">
              {c.title[0]}
              <br />
              <span className="text-[#6cc8bc]">{c.title[1]}</span>
            </h1>
            <p className="max-w-[540px] text-[15px] leading-relaxed text-[#c6d3de]">{c.body}</p>
            <div className="flex w-full flex-col gap-3">
              <p className="text-[11px] font-medium tracking-wider text-[#6cc8bc] uppercase">
                Download the app to continue
              </p>
              <div className="flex flex-wrap gap-3">
                <StoreButton href={links.ios} top="Download on the" label="App Store" />
                <StoreButton href={links.android} top="GET IT ON" label="Google Play" />
              </div>
              <a href={openHref} className="flex items-center gap-1 text-xs text-[#b6c6d3]">
                Already have the app?{' '}
                <span className="font-semibold text-[#6cc8bc]">
                  Open {ref ? 'my request' : 'the app'}
                </span>
                <ChevronRight size={14} />
              </a>
              <Link href={webHref} className="flex items-center gap-1 text-xs text-[#b6c6d3]">
                No phone handy?{' '}
                <span className="font-semibold text-[#6cc8bc]">Continue on the web</span>
                <ChevronRight size={14} />
              </Link>
            </div>
            <div className="hidden items-center gap-5 rounded-2xl border border-white/10 bg-[#0a1327]/80 p-4 pr-8 sm:flex">
              <span className="rounded-xl bg-white p-3">
                <Qr value={qr} />
              </span>
              <span>
                <span className="block font-semibold">On a computer?</span>
                <span className="mt-1 block max-w-[220px] text-xs text-[#b6c6d3]">
                  Scan with your phone camera to open the store page.
                </span>
              </span>
            </div>
          </div>

          <div
            className="relative mx-auto h-[420px] w-[322px] sm:h-[490px] sm:w-[390px] lg:h-[560px] lg:w-[460px]"
            aria-hidden
          >
            <div className="absolute top-0 left-0 h-[650px] w-[520px] origin-top-left scale-[0.62] sm:scale-75 lg:scale-[0.88]">
              <Stage3D className="absolute inset-0">
                <Layer depth={-80} className="absolute inset-x-16 bottom-0 h-16">
                  <div className="h-full w-full rounded-[50%] bg-black/45 blur-2xl" />
                </Layer>
                <Layer
                  depth={-30}
                  bob={1.5}
                  className="absolute top-8 right-0 h-[561px] w-[270px] rotate-[10deg]"
                >
                  <Phone className="h-full w-full">
                    {app === 'health' ? <OfferScreen /> : <CreditHomeScreen />}
                  </Phone>
                </Layer>
                <Layer
                  depth={40}
                  className="absolute top-24 left-6 h-[590px] w-[290px] -rotate-[12deg]"
                >
                  <Phone className="h-full w-full">
                    {app === 'health' ? <HealthHomeScreen /> : <CreditHomeScreen />}
                  </Phone>
                </Layer>
                <Layer depth={110} bob={3} className="absolute top-2 left-0">
                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0b1a2e]/90 px-4 py-3 shadow-xl">
                    <span className="flex size-8 items-center justify-center rounded-full bg-[#6cc8bc] text-[#0a1327]">
                      <Lock size={15} />
                    </span>
                    <span className="text-xs leading-tight">
                      <span className="block font-semibold">This link is only</span>
                      <span className="text-white/70">for you</span>
                    </span>
                  </div>
                </Layer>
                <Layer depth={130} bob={2} className="absolute right-0 bottom-10">
                  <div className="rounded-2xl bg-[#6cc8bc] px-6 py-4 text-[#0a1327] shadow-xl">
                    <p className="text-3xl font-bold">{c.badge[0]}</p>
                    <p className="text-xs font-medium">{c.badge[1]}</p>
                  </div>
                </Layer>
              </Stage3D>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1200px] text-center">
          <span className="rounded-full border border-[#2fc9b7]/40 bg-[#e6f6f3] px-3 py-1 text-[11px] font-medium tracking-wider text-[#0f766e] uppercase">
            What happens next
          </span>
          <h2 className="mt-4 text-[32px] font-bold tracking-tight sm:text-[40px]">
            Four simple steps
          </h2>
        </div>
        <ol className="mx-auto mt-10 grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.steps.map(([Icon, t, b], i) => (
            <li
              key={t}
              className="rounded-2xl border border-[#e4e7ec] bg-white p-6 shadow-[0_12px_30px_-24px_rgba(10,19,39,0.35)]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex size-10 items-center justify-center rounded-full ${i === 0 ? 'bg-[#6cc8bc] text-[#0a1327]' : 'bg-[#e6f6f3] text-[#0f766e]'}`}
                >
                  <Icon size={18} />
                </span>
                <span className="text-4xl font-semibold text-[#a8e3db]">0{i + 1}</span>
              </div>
              <h3 className="mt-6 font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-[#475467]">{b}</p>
            </li>
          ))}
        </ol>

        <div className="mx-auto mt-16 grid max-w-[1200px] items-center gap-10 lg:grid-cols-[520px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/patient.webp"
            alt="A patient talking with a doctor about paying for treatment"
            className="aspect-[520/420] w-full rounded-3xl object-cover"
          />
          <div className="flex flex-col items-start gap-5">
            <span className="rounded-full border border-[#2fc9b7]/40 bg-[#e6f6f3] px-3 py-1 text-[11px] font-medium tracking-wider text-[#0f766e] uppercase">
              {c.aboutEyebrow}
            </span>
            <h2 className="text-[32px] font-bold tracking-tight sm:text-[40px]">{c.aboutTitle}</h2>
            <p className="text-[15px] leading-relaxed text-[#475467]">{c.about}</p>
            <ul className="flex w-full flex-col gap-3 rounded-2xl bg-[#0a1327] p-6 text-sm text-[#dbe6ee]">
              {c.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#6cc8bc]" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-16 max-w-[1200px]">
          <Faq app={app} />
        </div>
      </section>

      <section className="bg-[radial-gradient(circle_at_50%_0%,#13505a_0%,#0b2132_55%,#060c1a_100%)] px-6 py-16 text-center text-white">
        <h2 className="text-[32px] font-bold tracking-tight">Ready to continue?</h2>
        <p className="mt-2 text-[#c6d3de]">
          Download the app to {ref ? 'open your request' : 'get started'}.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <StoreButton href={links.ios} top="Download on the" label="App Store" />
          <StoreButton href={links.android} top="GET IT ON" label="Google Play" />
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 bg-[#060c1a] px-6 py-6 text-xs text-[#96a9c6] sm:px-8 lg:px-[120px]">
        <p>
          Financing is subject to approval and to the terms shown before you accept. © 2026
          TrustLayer Africa.
        </p>
        <nav className="flex gap-6">
          <Link href="/#security">Privacy</Link>
          <Link href="/#faq">Terms</Link>
          <Link href="/#faq">Help</Link>
        </nav>
      </footer>
    </div>
  );
}
