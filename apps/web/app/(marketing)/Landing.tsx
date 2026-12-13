'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronRight,
  Eye,
  FilePlus2,
  Fingerprint,
  HeartPulse,
  IdCard,
  Landmark,
  Lock,
  Menu,
  Play,
  Receipt,
  Repeat,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
  Calculator,
  ClipboardCheck,
} from 'lucide-react';
import { LogoMark } from '@trustlayer/ui-web';
import { CreditHomeScreen, HealthHomeScreen, OfferScreen, Phone } from './Phones';
import { Layer, Stage3D } from './Stage3D';

const navy = '#0a1327';
const nav = [
  ['Home', '#top'],
  ['Products', '#products'],
  ['How it works', '#how-it-works'],
  ['Who it is for', '#start'],
  ['Security', '#security'],
  ['FAQ', '#faq'],
] as const;

/** Pill button with a round arrow, as in the design. */
function Cta({
  href,
  children,
  tone = 'teal',
}: {
  href: string;
  children: ReactNode;
  tone?: 'teal' | 'white' | 'navy' | 'outline';
}) {
  const styles = {
    teal: 'bg-[#2fc9b7] text-[#06231f] hover:bg-[#45d4c3]',
    white: 'bg-white text-[#0a1327] hover:bg-[#eef2f6]',
    navy: 'bg-[#0a1327] text-white hover:bg-[#16223d]',
    outline: 'border border-white/25 bg-white/5 text-white hover:bg-white/10',
  }[tone];
  const dot =
    tone === 'navy'
      ? 'bg-[#2fc9b7] text-[#0a1327]'
      : tone === 'outline'
        ? 'bg-white text-[#0a1327]'
        : 'bg-[#060c1a] text-white';
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-sm font-semibold transition ${styles}`}
    >
      {children}
      <span className={`flex size-8 items-center justify-center rounded-full ${dot}`}>
        <ChevronRight size={16} />
      </span>
    </Link>
  );
}

function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full border px-3 py-1 text-[11px] font-medium tracking-wider uppercase ${
        dark
          ? 'border-[#2fc9b7]/40 bg-[#2fc9b7]/12 text-[#6cc8bc]'
          : 'border-[#2fc9b7]/40 bg-[#e6f6f3] text-[#0f766e]'
      }`}
    >
      {children}
    </span>
  );
}

function IconDot({ Icon, dark }: { Icon: typeof Eye; dark?: boolean }) {
  return (
    <span
      className={`flex size-10 items-center justify-center rounded-full ${dark ? 'bg-[#6cc8bc] text-[#0a1327]' : 'bg-[#e6f6f3] text-[#0f766e]'}`}
    >
      <Icon size={18} />
    </span>
  );
}

const sectionIds = nav.map(([, h]) => h.slice(1));

/** Fixed header: transparent over the hero, solid once you scroll, hides while scrolling down,
 * and highlights the section you are reading. */
function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [active, setActive] = useState('top');

  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 24);
        setHidden(y > 480 && y > last + 4);
        if (y < last - 4 || y <= 480) setHidden(false);
        last = y;
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const els = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => b.boundingClientRect.top - a.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && close();
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const solid = scrolled || open;
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[transform,background-color,box-shadow,padding] duration-300 motion-reduce:transition-none ${
        hidden && !open ? '-translate-y-full' : 'translate-y-0'
      } ${
        solid
          ? 'bg-[#060c1a]/85 py-3 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md'
          : 'bg-transparent pt-6 pb-3'
      }`}
    >
      <div className="relative mx-auto flex max-w-[1264px] items-center justify-between gap-4 px-6 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 text-white"
          aria-label="Trustlayer Africa home"
        >
          <LogoMark size={34} inverse />
          <span className="leading-none">
            <span className="block text-2xl font-bold tracking-tight">Trustlayer</span>
            <span className="block pl-0.5 text-[10px] font-medium tracking-[0.3em] text-[#96a9c6]">
              AFRICA
            </span>
          </span>
        </Link>
        <nav
          aria-label="Main"
          className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] p-1.5 text-[13px] text-[#dbe6ee] lg:flex"
        >
          {nav.map(([l, h]) => {
            const on = active === h.slice(1);
            return (
              <a
                key={l}
                href={h}
                aria-current={on ? 'true' : undefined}
                className={`rounded-full px-4 py-2 transition-colors ${
                  on ? 'bg-white/12 font-medium text-white' : 'hover:text-white'
                }`}
              >
                {l}
              </a>
            );
          })}
        </nav>
        <div className="hidden items-center gap-6 lg:flex">
          <a
            href="/credit/sign-in"
            className="text-[13px] font-medium text-white hover:text-[#6cc8bc]"
          >
            Sign in
          </a>
          <Cta href="#start" tone="white">
            Get started
          </Cta>
        </div>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        {open && (
          <div className="absolute inset-x-5 top-[calc(100%+12px)] flex flex-col gap-1 rounded-2xl border border-white/10 bg-[#0b1a2e] p-3 shadow-2xl lg:hidden">
            {nav.map(([l, h]) => {
              const on = active === h.slice(1);
              return (
                <a
                  key={l}
                  href={h}
                  onClick={() => setOpen(false)}
                  aria-current={on ? 'true' : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm ${
                    on ? 'bg-white/10 font-medium text-white' : 'text-[#dbe6ee] hover:bg-white/5'
                  }`}
                >
                  {l}
                </a>
              );
            })}
            <a
              href="/credit/sign-in"
              onClick={() => setOpen(false)}
              className="mt-2 rounded-full border border-white/20 py-2.5 text-center text-sm font-semibold text-white"
            >
              Sign in
            </a>
            <a
              href="#start"
              onClick={() => setOpen(false)}
              className="rounded-full bg-white py-2.5 text-center text-sm font-semibold text-[#0a1327]"
            >
              Get started
            </a>
          </div>
        )}
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section
      id="top"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#060c1a_0%,#0b2132_42%,#2f5a66_70%,#cfe2e4_88%,#f8fafb_100%)] pt-[74px] pb-16"
    >
      <div className="mx-auto grid max-w-[1264px] items-center gap-10 px-6 pt-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:pt-16 xl:grid-cols-[minmax(0,1fr)_520px]">
        <div className="flex flex-col items-start gap-6">
          <Eyebrow dark>Welcome to TrustLayer Africa</Eyebrow>
          <h1 className="text-[42px] leading-[1.03] font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
            Healthcare you can <span className="text-[#6cc8bc]">afford</span>.
            <br className="hidden sm:block" /> Credit you can{' '}
            <span className="text-[#6cc8bc]">understand</span>.
          </h1>
          <p className="max-w-[500px] text-base leading-relaxed text-[#c6d3de]">
            TrustLayer lets patients pay for treatment over time, and gives lenders a clear,
            consent-based view of a borrower’s finances. One secure identity. Two products built
            around you.
          </p>
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <Cta href="/get-the-app?app=health">
              <span className="sm:hidden">Get financing</span>
              <span className="hidden sm:inline">Get treatment financing</span>
            </Cta>
            <a
              href="#how-it-works"
              className="flex items-center gap-3 text-[13px] font-medium text-white"
              aria-label="See how it works"
            >
              <span className="flex size-[52px] sm:size-12 items-center justify-center rounded-full bg-white text-[#060c1a]">
                <Play size={18} fill="currentColor" />
              </span>
              <span className="hidden sm:inline">See how it works</span>
            </a>
          </div>
          <ul className="flex flex-col gap-2.5 text-[13px] text-[#b6c6d3] sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-2 sm:text-xs">
            {['Your permission first', 'Hospitals paid directly', 'Terms before you accept'].map(
              (t) => (
                <li key={t} className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#6cc8bc]" />
                  {t}
                </li>
              ),
            )}
          </ul>
        </div>
        <div
          className="relative mx-auto h-[420px] w-[322px] sm:h-[490px] sm:w-[390px] lg:h-[520px] lg:w-[420px] xl:h-[650px] xl:w-[520px]"
          aria-hidden
        >
          <div className="absolute top-0 left-0 h-[650px] w-[520px] origin-top-left scale-[0.62] sm:scale-75 lg:scale-[0.8] xl:scale-100">
            <Stage3D className="absolute inset-0">
              <Layer depth={-80} className="absolute inset-x-16 bottom-0 h-16">
                <div className="h-full w-full rounded-[50%] bg-black/45 blur-2xl" />
              </Layer>
              <Layer
                depth={-30}
                bob={1.5}
                className="absolute top-0 right-6 h-[561px] w-[270px] rotate-[8deg]"
              >
                <Phone className="h-full w-full">
                  <CreditHomeScreen />
                </Phone>
              </Layer>
              <Layer
                depth={40}
                className="absolute top-16 left-8 h-[560px] w-[290px] -rotate-[6deg]"
              >
                <Phone className="h-full w-full">
                  <OfferScreen />
                </Phone>
              </Layer>
              <Layer depth={110} bob={3} className="absolute top-0 left-0">
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0b1a2e]/90 px-4 py-3 text-white shadow-xl">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#6cc8bc] text-[#0a1327]">
                    <ShieldCheck size={16} />
                  </span>
                  <span className="text-xs leading-tight">
                    <span className="block font-semibold">Your permission,</span>
                    <span className="text-white/70">every time</span>
                  </span>
                </div>
              </Layer>
              <Layer depth={130} bob={2} className="absolute right-0 bottom-16">
                <div className="rounded-2xl bg-[#6cc8bc] px-6 py-4 text-[#0a1327] shadow-xl">
                  <p className="text-3xl font-bold">5 steps</p>
                  <p className="text-xs font-medium">from request to payment plan</p>
                </div>
              </Layer>
            </Stage3D>
          </div>
        </div>
      </div>
      <div
        id="products"
        className="mx-auto mt-10 grid max-w-[1264px] scroll-mt-24 gap-4 px-6 lg:grid-cols-[300px_1fr] sm:px-8"
      >
        <a href="#how-it-works" className="group relative h-[190px] overflow-hidden rounded-3xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/how-it-works.webp"
            alt="Two friends looking at TrustLayer on a phone"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-[#060c1a]/80 to-transparent" />
          <span className="absolute bottom-5 left-5 text-white">
            <span className="block text-xl font-semibold">How does it work?</span>
            <span className="flex items-center gap-1 text-sm text-[#6cc8bc]">
              Learn more <ChevronRight size={14} />
            </span>
          </span>
        </a>
        <div className="grid rounded-3xl border border-white/10 bg-[#101c35] p-7 text-white sm:grid-cols-3">
          {[
            [
              HeartPulse,
              'Healthcare financing',
              'Pay part now, the rest in instalments. Hospitals are paid directly.',
            ],
            [
              IdCard,
              'Financial identity',
              'One verified identity you control, reused only with your consent.',
            ],
            [
              Landmark,
              'Lender intelligence',
              'Explainable, consent-based assessments by dashboard or API.',
            ],
          ].map(([Icon, t, b], i) => (
            <div
              key={t as string}
              className={`flex flex-col gap-3 py-4 sm:py-0 ${i > 0 ? 'border-white/10 sm:border-l sm:pl-6' : ''} ${i < 2 ? 'sm:pr-6' : ''}`}
            >
              <IconDot Icon={Icon as typeof Eye} dark />
              <p className="text-[15px] font-semibold">{t as string}</p>
              <p className="text-xs leading-relaxed text-[#b6c6d3]">{b as string}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Mission() {
  return (
    <section className="bg-[#f8fafb]">
      <div className="mx-auto grid max-w-[1264px] items-center gap-12 px-6 pt-10 pb-14 sm:py-20 lg:grid-cols-[minmax(0,560px)_1fr] sm:px-8">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/mission.webp"
            alt="A doctor and a nurse talking with a patient in a Nigerian clinic"
            className="aspect-[560/460] w-full rounded-3xl object-cover"
          />
          <span className="absolute bottom-5 left-5 flex items-center gap-2 rounded-full bg-[#0a1327]/85 px-4 py-2 text-xs font-medium text-white backdrop-blur">
            <span className="size-2 rounded-full bg-[#6cc8bc]" /> Nigeria first, then across Africa
          </span>
        </div>
        <div className="flex flex-col items-start gap-6">
          <Eyebrow>Why TrustLayer</Eyebrow>
          <h2
            className="text-[32px] leading-tight font-bold tracking-tight sm:text-[40px]"
            style={{ color: navy }}
          >
            The financial foundation behind better access to care
          </h2>
          {[
            [
              HeartPulse,
              'Our mission',
              'Reduce information gaps and improve affordability assessments, so more people and businesses can reach the financing they can responsibly carry.',
            ],
            [
              Eye,
              'Our vision',
              'Intelligent financial infrastructure that makes financial identity more accessible and helps more people reach essential services across Africa.',
            ],
          ].map(([Icon, t, b]) => (
            <div key={t as string} className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#6cc8bc] text-[#0a1327] sm:size-10">
                {(() => {
                  const I = Icon as typeof Eye;
                  return <I size={18} />;
                })()}
              </span>
              <div>
                <h3 className="text-xl font-semibold sm:text-base" style={{ color: navy }}>
                  {t as string}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#475467]">{b as string}</p>
              </div>
            </div>
          ))}
          <div className="flex w-full items-center justify-between gap-2 rounded-full bg-[#0a1327] py-2 pr-2 pl-4 text-white sm:gap-4 sm:pl-6">
            <span className="flex min-w-0 items-center gap-2.5 text-xs leading-snug sm:gap-2 sm:text-sm">
              <ShieldCheck size={18} className="shrink-0 text-[#6cc8bc] sm:hidden" />
              <Lock size={15} className="hidden shrink-0 text-[#6cc8bc] sm:block" />
              Your data, your control. Every step needs your permission.
            </span>
            <span className="shrink-0 sm:hidden">
              <Link
                href="#security"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2fc9b7] py-1 pr-1 pl-3 text-[11px] font-semibold text-[#06231f]"
              >
                Learn more
                <span className="flex size-6 items-center justify-center rounded-full bg-[#060c1a] text-white">
                  <ChevronRight size={14} />
                </span>
              </Link>
            </span>
            <span className="hidden shrink-0 sm:block">
              <Cta href="#security">Learn more</Cta>
            </span>
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-[1264px] gap-6 px-6 pt-4 pb-14 sm:grid-cols-2 sm:gap-8 sm:border-t sm:border-[#e4e7ec] sm:pt-14 lg:grid-cols-4 sm:px-8">
        {[
          ['5', 'steps from request to payment plan'],
          ['2', 'products on one secure foundation'],
          ['1', 'financial identity that you control'],
          ['15', 'clear statuses, so you always know where you are'],
        ].map(([n, t]) => (
          <div
            key={t}
            className="relative border-t border-[#e4e7ec] pt-5 before:absolute before:-top-px before:left-0 before:h-0.5 before:w-16 before:bg-[#2fc9b7] sm:border-0 sm:pt-0 sm:before:hidden"
          >
            <p className="text-5xl font-semibold tracking-tight" style={{ color: navy }}>
              {n}
            </p>
            <p className="mt-2 text-sm text-[#475467] sm:max-w-[200px]">{t}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function StartHere() {
  const options = [
    [
      Stethoscope,
      'I need treatment',
      'Apply for healthcare financing through a participating hospital.',
      'Apply for financing',
      '/get-the-app?app=health',
    ],
    [
      UserCheck,
      'I want my financial profile',
      'Build a reusable financial identity and see what shapes it.',
      'Open the Credit app',
      '/get-the-app?app=credit',
    ],
    [
      Building2,
      'I run a hospital',
      'Offer payment plans. Approved bills are paid to you directly.',
      'Register your hospital',
      '/register/hospital',
    ],
    [
      Landmark,
      'I am a lender',
      'Request consent-based, explainable assessments.',
      'Request access',
      '/register/institution',
    ],
  ] as const;
  return (
    <section
      id="start"
      className="scroll-mt-20 bg-[linear-gradient(180deg,#060c1a,#0a1327)] px-6 sm:px-8 py-20 text-white"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-4 text-center">
        <Eyebrow dark>Start here</Eyebrow>
        <h2 className="text-[32px] font-bold tracking-tight sm:text-[44px]">
          Where would you like to go?
        </h2>
        <p className="text-sm text-[#b6c6d3]">
          Choose the option that describes you. You will be taken to the right place.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {options.map(([Icon, t, b, cta, href]) => (
          <Link
            key={t}
            href={href}
            className="group flex min-h-[240px] flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-[#2fc9b7]/50 hover:bg-white/[0.07]"
          >
            <IconDot Icon={Icon} dark />
            <div className="flex-1">
              <h3 className="text-lg font-semibold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b6c6d3]">{b}</p>
            </div>
            <span className="flex items-center justify-between text-sm font-medium text-[#6cc8bc]">
              {cta}
              <span className="flex size-8 items-center justify-center rounded-full bg-[#2fc9b7] text-[#0a1327] transition group-hover:translate-x-1">
                <ArrowRight size={15} />
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    [
      FilePlus2,
      'Your hospital starts a request',
      'The hospital enters your bill and sends you a secure link.',
    ],
    [Eye, 'You give permission', 'You choose what to share, for this request only.'],
    [
      Calculator,
      'We check affordability',
      'We assess what you can comfortably repay. Some requests are reviewed by a person.',
    ],
    [
      ClipboardCheck,
      'You review and accept',
      'See the full terms. Accept, then pay the initial contribution.',
    ],
    [
      Receipt,
      'Hospital paid, you repay',
      'TrustLayer pays the approved balance. You repay over the agreed period.',
    ],
  ] as const;
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-[#f8fafb] px-6 sm:px-8 py-20">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-8">
        <div className="flex max-w-[620px] flex-col items-start gap-5">
          <Eyebrow>How it works for patients</Eyebrow>
          <h2
            className="text-[32px] leading-tight font-bold tracking-tight sm:text-[44px]"
            style={{ color: navy }}
          >
            From treatment plan to payment plan in five steps
          </h2>
        </div>
        <div className="flex max-w-[360px] flex-col items-start gap-5">
          <p className="text-sm text-[#475467]">
            You stay in control at every step, and you see every term before you agree to anything.
          </p>
          <Cta href="/get-the-app?app=health">Get treatment financing</Cta>
        </div>
      </div>
      <ol className="mx-auto mt-12 grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map(([Icon, t, b], i) => (
          <li
            key={t}
            className="flex flex-col gap-3 rounded-3xl border border-[#e4e7ec] bg-white p-5 shadow-[0_12px_30px_-18px_rgba(10,19,39,0.25)]"
          >
            <div className="flex items-start justify-between">
              <span
                className={`flex size-10 items-center justify-center rounded-full ${i === 0 ? 'bg-[#6cc8bc] text-[#0a1327]' : 'bg-[#e6f6f3] text-[#0f766e]'}`}
              >
                <Icon size={17} />
              </span>
              <span
                className="text-3xl font-semibold text-[#a9e3da]"
                aria-hidden
              >{`0${i + 1}`}</span>
            </div>
            <h3 className="text-[15px] font-semibold" style={{ color: navy }}>
              <span className="sr-only">{`Step ${i + 1}: `}</span>
              {t}
            </h3>
            <p className="text-xs leading-relaxed text-[#475467]">{b}</p>
          </li>
        ))}
      </ol>
      <div className="mx-auto mt-10 grid max-w-[1200px] items-center gap-10 overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_70%_20%,#13505a_0%,#0b2132_45%,#060c1a_100%)] p-8 text-white sm:p-12 lg:grid-cols-2">
        <div className="flex flex-col items-start gap-4">
          <Eyebrow dark>A simple example</Eyebrow>
          <h3 className="text-[28px] leading-tight font-semibold sm:text-[34px]">
            See the numbers before you say yes
          </h3>
          <p className="max-w-[440px] text-sm text-[#b6c6d3]">
            Illustrative only. Your real amounts, fee, repayment period and due dates are shown in
            your offer before you accept.
          </p>
        </div>
        <figure>
          <div className="flex items-end justify-between">
            <figcaption className="text-xs text-[#b6c6d3]">Medical bill</figcaption>
            <p className="font-mono text-2xl">₦500,000</p>
          </div>
          <div
            className="mt-4 flex h-9 gap-1"
            role="img"
            aria-label="You pay ₦100,000 first; TrustLayer pays the hospital ₦400,000"
          >
            <span className="w-1/5 rounded-lg bg-[#6cc8bc]" />
            <span className="flex-1 rounded-lg bg-gradient-to-r from-[#2fc9b7] to-[#0f8a7e]" />
          </div>
          <div className="mt-3 flex text-xs">
            <div className="w-1/5 min-w-[90px]">
              <p className="text-[#6cc8bc]">You pay first</p>
              <p className="font-mono">₦100,000</p>
            </div>
            <div className="pl-2">
              <p className="text-[#6cc8bc]">TrustLayer pays the hospital the rest</p>
              <p className="font-mono">₦400,000</p>
            </div>
          </div>
          <p className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-[#dbe6ee]">
            <Repeat size={14} className="text-[#6cc8bc]" /> You repay ₦400,000 plus disclosed
            charges over the agreed period.
          </p>
        </figure>
      </div>
    </section>
  );
}

function Audiences() {
  const list = (items: string[], dark: boolean) => (
    <ul className="flex flex-col gap-3">
      {items.map((t) => (
        <li
          key={t}
          className={`flex items-center gap-3 text-sm ${dark ? 'text-[#dbe6ee]' : 'text-[#475467]'}`}
        >
          <ShieldCheck size={15} className="shrink-0 text-[#2fc9b7]" />
          {t}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="bg-[#f8fafb] px-6 sm:px-8 pb-20">
      <div className="mx-auto grid max-w-[1200px] gap-6 lg:grid-cols-2">
        <article className="flex flex-col items-start gap-5 rounded-[32px] bg-[linear-gradient(160deg,#12343f,#0a1327)] p-6 text-white sm:p-9">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/individual.webp"
            alt="A woman checking her financial profile on her phone"
            className="aspect-[2/1] w-full rounded-2xl object-cover sm:aspect-[515/180]"
          />
          <Eyebrow dark>For individuals and businesses</Eyebrow>
          <IconDot Icon={IdCard} dark />
          <h2 className="text-[26px] font-semibold sm:text-[30px]">
            A financial profile you control
          </h2>
          {list(
            [
              'Verify your identity once and reuse it',
              'Connect the accounts you choose, read-only',
              'See every factor and the evidence behind it',
              'Ask for a correction if something is wrong',
            ],
            true,
          )}
          <Cta href="/get-the-app?app=credit">Build my financial profile</Cta>
        </article>
        <article className="flex flex-col items-start gap-5 rounded-[32px] border border-[#e4e7ec] bg-white p-6 sm:p-9">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/lender.webp"
            alt="A credit analyst reviewing an assessment report"
            className="aspect-[2/1] w-full rounded-2xl object-cover sm:aspect-[515/180]"
          />
          <Eyebrow>For lenders</Eyebrow>
          <IconDot Icon={Landmark} />
          <h2 className="text-[26px] font-semibold sm:text-[30px]" style={{ color: navy }}>
            A result lenders can rely on
          </h2>
          {list(
            [
              'Request an assessment with the borrower’s consent',
              'Income, cash-flow and affordability insight',
              'Every report shows its sources and how fresh they are',
              'Use the dashboard or connect through the API',
            ],
            false,
          )}
          <Cta href="/register/institution" tone="navy">
            Request lender access
          </Cta>
        </article>
      </div>
    </section>
  );
}

function Security() {
  const items = [
    [
      Fingerprint,
      'Consent first',
      'Nothing is checked until you agree, and you can withdraw permission at any time.',
    ],
    [
      HeartPulse,
      'Your health stays separate',
      'Medical details are never used to judge your creditworthiness.',
    ],
    [
      Search,
      'Results you can understand',
      'Every assessment lists its reasons, sources and how recent they are.',
    ],
    [Users, 'People in the loop', 'Uncertain or unusual applications are reviewed by a person.'],
  ] as const;
  return (
    <section
      id="security"
      className="scroll-mt-20 bg-[linear-gradient(180deg,#0a1327,#060c1a)] px-6 sm:px-8 py-20 text-white"
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-[600px] flex-col items-start gap-5">
          <Eyebrow dark>Privacy and trust</Eyebrow>
          <h2 className="text-[32px] leading-tight font-bold tracking-tight sm:text-[44px]">
            Built so you stay in control of your data
          </h2>
        </div>
        <p className="text-sm text-[#b6c6d3]">
          This is how TrustLayer is designed, not only what it promises.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([Icon, t, b]) => (
          <div
            key={t}
            className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6"
          >
            <IconDot Icon={Icon} dark />
            <h3 className="text-base font-semibold">{t}</h3>
            <p className="text-sm leading-relaxed text-[#b6c6d3]">{b}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const faqs = [
  [
    'Do I need a separate Credit account to apply for healthcare financing?',
    'No separate sign-up. When you apply, you link your TrustLayer Credit profile inside the Healthcare app so we can check what you can afford, then a TrustLayer officer approves the request. No profile yet? We set one up with you in a few steps.',
  ],
  [
    'Will my hospital see my finances?',
    'No. Your hospital sees the status of your request and the approved amount only. Your bank data and assessment stay private.',
  ],
  [
    'Is approval guaranteed?',
    'No. We assess what you can comfortably repay for each request. Some requests are reviewed by a person, and some are not approved.',
  ],
  [
    'What will it cost?',
    'You pay an initial contribution, then repay the rest with a disclosed fee over an agreed period. You see every amount and date in your offer before you accept.',
  ],
  [
    'Which hospitals take part?',
    'Participating hospitals are listed in the app. If yours is not there, you can ask it to join from the hospital search.',
  ],
  [
    'Can I take back my permission?',
    'Yes. You can withdraw permission at any time from your profile. It stops new checks; payment plans you already accepted continue.',
  ],
] as const;

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="scroll-mt-20 bg-[#f8fafb] px-6 sm:px-8 py-20">
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[1fr_620px]">
        <div className="flex flex-col items-start gap-5">
          <Eyebrow>Questions</Eyebrow>
          <h2
            className="text-[32px] font-bold tracking-tight sm:text-[40px]"
            style={{ color: navy }}
          >
            Things people ask us
          </h2>
          <p className="text-sm text-[#475467]">
            Cannot find your answer? Our team is happy to help.
          </p>
          <Cta href="mailto:support@trustlayer.example" tone="navy">
            Contact support
          </Cta>
        </div>
        <ul className="flex flex-col gap-3">
          {faqs.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <li
                key={q}
                className={`rounded-2xl border bg-white transition ${isOpen ? 'border-[#2fc9b7]/60 shadow-[0_12px_30px_-18px_rgba(10,19,39,0.25)]' : 'border-[#e4e7ec]'}`}
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left text-base font-semibold sm:py-4 sm:text-sm"
                    style={{ color: navy }}
                  >
                    {q}
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full transition ${isOpen ? 'rotate-180 bg-[#2fc9b7] text-[#0a1327]' : 'bg-[#f2f4f7] text-[#344054]'}`}
                    >
                      <ChevronDown size={16} />
                    </span>
                  </button>
                </h3>
                {isOpen && (
                  <p id={`faq-${i}`} className="px-5 pb-5 text-sm leading-relaxed text-[#475467]">
                    {a}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-[#f8fafb] px-6 sm:px-8 pb-20">
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-8 overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_80%_0%,#13505a_0%,#0b2132_45%,#060c1a_100%)] p-8 text-white sm:p-14 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col items-start gap-5">
          <Eyebrow dark>Get started</Eyebrow>
          <h2 className="text-[36px] leading-tight font-bold tracking-tight sm:text-5xl">
            Ready when you are
          </h2>
          <p className="max-w-[520px] text-sm text-[#b6c6d3]">
            Find a participating hospital, or build your financial profile. It takes a few minutes
            and you decide what to share.
          </p>
          <div className="flex flex-wrap gap-3">
            <Cta href="/get-the-app?app=health">Find a hospital</Cta>
            <Cta href="/get-the-app?app=credit" tone="outline">
              Build my profile
            </Cta>
          </div>
        </div>
        <div className="relative hidden h-[360px] lg:block">
          <Stage3D className="absolute inset-0">
            <Layer depth={30} className="absolute top-6 left-10 h-[560px] w-[270px] rotate-[6deg]">
              <Phone className="h-full w-full">
                <HealthHomeScreen />
              </Phone>
            </Layer>
          </Stage3D>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const cols = [
    [
      'Products',
      [
        ['TrustLayer Healthcare', '/get-the-app?app=health'],
        ['TrustLayer Credit', '/get-the-app?app=credit'],
      ],
    ],
    [
      'Partners',
      [
        ['For hospitals', '/register/hospital'],
        ['For lenders', '/register/institution'],
        ['API documentation', '/lender/api'],
      ],
    ],
    [
      'Company',
      [
        ['About', '#top'],
        ['Contact', 'mailto:hello@trustlayer.example'],
        ['Help centre', '#faq'],
      ],
    ],
    [
      'Legal',
      [
        ['Privacy', '#security'],
        ['Terms', '#faq'],
        ['Data protection', '#security'],
      ],
    ],
  ] as const;
  return (
    <footer className="bg-[#060c1a] px-6 sm:px-8 pt-16 pb-8 text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="flex flex-col gap-4">
          <span className="flex items-center gap-3">
            <LogoMark size={34} inverse />
            <span className="leading-none">
              <span className="block text-2xl font-bold tracking-tight">Trustlayer</span>
              <span className="block pl-0.5 text-[10px] font-medium tracking-[0.3em] text-[#96a9c6]">
                AFRICA
              </span>
            </span>
          </span>
          <p className="max-w-[260px] text-sm text-[#96a9c6]">
            AI-powered financial intelligence and embedded financing for Africa.
          </p>
        </div>
        {cols.map(([h, links]) => (
          <nav key={h} aria-label={h} className="flex flex-col gap-3 text-sm">
            <p className="text-xs font-semibold tracking-wider text-[#6cc8bc] uppercase">{h}</p>
            {links.map(([l, href]) => (
              <Link key={l} href={href} className="text-[#dbe6ee] hover:text-white">
                {l}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <div className="mx-auto mt-14 flex max-w-[1200px] flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#96a9c6]">
        <p>
          Financing is subject to approval and to the terms shown before you accept. Example amounts
          are illustrative. © 2026 TrustLayer Africa.
        </p>
        <Link href="/hospital/sign-in" className="text-[#dbe6ee] hover:text-white">
          Staff sign in
        </Link>
      </div>
    </footer>
  );
}

/** R03 · Landing v2 (Figma: App design › 191:4972 desktop, 191:5517 mobile). */
export function Landing() {
  return (
    <div className="bg-[#f8fafb] font-sans antialiased">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <Header />
      <Hero />
      <main id="main">
        <Mission />
        <StartHere />
        <HowItWorks />
        <Audiences />
        <Security />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
