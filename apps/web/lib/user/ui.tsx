'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Eye, EyeOff, LifeBuoy, ShieldCheck } from 'lucide-react';
import { cn, Input } from '@trustlayer/ui-web';

export type Product = 'credit' | 'health';

const PANELS: Record<Product | 'identity', { title: string; points: string[] }> = {
  credit: {
    title: 'Your financial identity, in your hands',
    points: [
      'You choose exactly what to share',
      'Every finding shows its evidence',
      'Read-only access you can remove any time',
    ],
  },
  health: {
    title: 'Healthcare you can afford',
    points: [
      'Pay part now, spread the rest',
      'Your hospital sees only your status',
      'Medical details never affect your credit',
    ],
  },
  identity: {
    title: 'Verify once. Unlock everything.',
    points: [
      'Your NIN and BVN confirm it is really you',
      'We use them only to verify your identity',
      'You can remove your data at any time',
    ],
  },
};

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <svg width="30" height="30" viewBox="0 0 84 84" aria-hidden>
      <rect width="84" height="18" rx="5" fill={dark ? '#0a1327' : '#fff'} />
      <rect x="10.5" y="33" width="63" height="18" rx="5" fill={dark ? '#0a1327' : '#fff'} />
      <rect x="21" y="66" width="42" height="18" rx="5" fill="#2dd4bf" />
    </svg>
  );
}

/** WO / WH / WV split layout: brand panel on the left, one focused task on the right. */
export function AuthShell({
  product,
  panel,
  back,
  footer = 'By continuing you agree to the Terms and the Privacy notice.',
  children,
}: {
  product: Product;
  panel?: 'identity';
  back?: string | (() => void);
  footer?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const p = PANELS[panel ?? product];
  return (
    <div className="min-h-screen bg-background-primary lg:grid lg:grid-cols-[minmax(380px,560px)_1fr]">
      <aside className="relative flex flex-col overflow-hidden bg-[#060c1a] px-6 py-6 text-white sm:px-10 lg:sticky lg:top-0 lg:h-screen lg:py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/4 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(47,201,183,0.35),transparent_65%)] blur-2xl"
        />
        <Link href="/" className="relative flex items-center gap-3" aria-label="Trustlayer home">
          <Logo />
          <span className="text-xl font-semibold tracking-tight">Trustlayer</span>
          <span className="rounded-full border border-[#2fc9b7]/40 bg-[#2fc9b7]/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#6cc8bc]">
            {product === 'credit' ? 'CREDIT' : 'HEALTHCARE'}
          </span>
        </Link>
        <div className="relative my-auto hidden flex-col gap-6 py-10 lg:flex">
          <h2 className="max-w-[420px] text-[40px] leading-[1.1] font-bold tracking-tight">
            {p.title}
          </h2>
          <ul className="flex flex-col gap-4">
            {p.points.map((x) => (
              <li key={x} className="flex items-center gap-3 text-[15px] text-[#c6d3de]">
                <span className="flex size-10 items-center justify-center rounded-full bg-white/10">
                  <ShieldCheck size={16} className="text-[#6cc8bc]" />
                </span>
                {x}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative hidden text-[13px] text-[#96a9c6] lg:block">
          AI-powered financial intelligence, built for Africa.
        </p>
      </aside>
      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between text-[13px]">
          {back ? (
            <button
              type="button"
              onClick={() => (typeof back === 'string' ? router.push(back) : back())}
              className="flex items-center gap-1.5 font-medium text-text-secondary hover:text-text-primary"
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          <a
            href="mailto:support@trustlayer.africa"
            className="flex items-center gap-1.5 text-text-secondary"
          >
            <LifeBuoy size={15} /> Need help?
          </a>
        </div>
        <div className="mx-auto my-auto flex w-full max-w-[440px] flex-col gap-6 py-10">
          {children}
        </div>
        <p className="text-center text-xs text-text-muted">{footer}</p>
      </main>
    </div>
  );
}

export function Heading({ title, body }: { title: string; body?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-[28px] leading-tight font-bold tracking-tight text-text-primary">
        {title}
      </h1>
      {body && <p className="text-[15px] leading-relaxed text-text-secondary">{body}</p>}
    </div>
  );
}

/** "Step 1 of 5 · Create account" with segmented progress. */
export function StepBar({
  step,
  of,
  label,
  prefix = 'Step',
}: {
  step: number;
  of: number;
  label: string;
  prefix?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-text-secondary">
          {prefix} {step} of {of}
        </span>
        <span className="font-semibold text-brand-accent">{label}</span>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: of }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full',
              i < step ? 'bg-brand-accent' : 'bg-border-default',
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function TextLink({
  href,
  onClick,
  children,
}: {
  href?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const cls = 'text-center text-sm font-semibold text-brand-accent hover:underline';
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

/** Password input with a show/hide toggle. */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete = 'current-password',
  invalid,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        invalid={invalid}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="pr-11"
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute top-1/2 right-3 -translate-y-1/2 text-text-muted hover:text-text-primary"
      >
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

export const passwordChecks = (pw: string) => [
  { label: 'At least 10 characters', ok: pw.length >= 10 },
  { label: 'A number and a symbol', ok: /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw) },
];
export const passwordOk = (pw: string) => passwordChecks(pw).every((c) => c.ok);

export function PasswordChecks({ value }: { value: string }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
      {passwordChecks(value).map((c) => (
        <li
          key={c.label}
          className={cn(
            'flex items-center gap-1.5 text-xs',
            c.ok ? 'text-status-success' : 'text-text-muted',
          )}
        >
          <Check size={13} strokeWidth={3} className={c.ok ? '' : 'opacity-40'} /> {c.label}
        </li>
      ))}
    </ul>
  );
}

/** Six boxes for a one-time code; accepts typing and paste. */
export function CodeInput({
  value,
  onChange,
  invalid,
  onComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  onComplete?: (v: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const set = (v: string) => {
    const clean = v.replace(/\D/g, '').slice(0, 6);
    onChange(clean);
    if (clean.length === 6) onComplete?.(clean);
    refs.current[Math.min(clean.length, 5)]?.focus();
  };
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          maxLength={6}
          value={value[i] ?? ''}
          autoFocus={i === 0}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '');
            if (d.length > 1) return set(value.slice(0, i) + d);
            const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, 6);
            set(d ? next : value.slice(0, i));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i] && i > 0) {
              set(value.slice(0, i - 1));
              e.preventDefault();
            }
          }}
          className={cn(
            'size-12 rounded-xl border bg-surface-primary text-center text-xl font-semibold text-text-primary outline-none focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/25 sm:size-14',
            invalid ? 'border-status-danger' : 'border-border-default',
          )}
        />
      ))}
    </div>
  );
}

/** "Resend code in 0:42" countdown. */
export function Resend({ onResend }: { onResend: () => void }) {
  const [left, setLeft] = useState(42);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return left > 0 ? (
    <p className="text-center text-sm text-text-muted">
      Resend code in 0:{String(left).padStart(2, '0')}
    </p>
  ) : (
    <TextLink
      onClick={() => {
        onResend();
        setLeft(42);
      }}
    >
      Resend code
    </TextLink>
  );
}
