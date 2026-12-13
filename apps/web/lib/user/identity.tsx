'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Clock3, Lock, ServerCrash, ShieldCheck } from 'lucide-react';
import { Banner, Button, Checkbox, Field, Input, buttonClass, cn } from '@trustlayer/ui-web';
import { api, errorMessage, flow, isStatus, isUnavailable } from './api';
import { useIdentity, useRequireSession } from './auth';
import { CodeStep } from './CodeStep';
import { AuthShell, Heading, StepBar, TextLink, type Product } from './ui';

const home = (p: Product) => `/${p}`;
const base = (p: Product) => `/${p}/verify`;
/** Where full access takes the user next: Healthcare goes back to the hospital request. */
const after = (p: Product) =>
  p === 'health' && flow.get().reference ? '/health?continue=1' : home(p);

const Steps = ({ step, label }: { step: number; label: string }) => (
  <StepBar prefix="Identity · step" step={step} of={4} label={label} />
);

const unlocks: Record<Product, { basic: string[]; full: string[] }> = {
  credit: {
    basic: ['Connect accounts and upload documents', 'See your money in and money out'],
    full: [
      'Run an AI analysis',
      'Build your financial identity',
      'Share your profile with a lender',
    ],
  },
  health: {
    basic: ['Browse participating hospitals', 'See requests sent to you'],
    full: ['Apply for financing', 'Receive and accept offers', 'Make and track repayments'],
  },
};

function fail(router: ReturnType<typeof useRouter>, p: Product) {
  flow.set({ failRef: `VF-${Math.floor(1000 + Math.random() * 9000)}` });
  router.push(`${base(p)}/unavailable`);
}

/** WV1 / WHV1 Why we ask */
export function VerifyIntro({ product }: { product: Product }) {
  const router = useRouter();
  const ok = useRequireSession(product);
  const id = useIdentity(ok);
  const [agree, setAgree] = useState(false);
  if (id.data?.access === 'full') {
    return (
      <AuthShell product={product} panel="identity" back={home(product)}>
        <Heading
          title="You are already verified"
          body="Your NIN and BVN are confirmed. Everything is unlocked."
        />
        <Link href={home(product)} className={buttonClass('primary')}>
          Go to my dashboard
        </Link>
      </AuthShell>
    );
  }
  const u = unlocks[product];
  return (
    <AuthShell product={product} panel="identity" back={home(product)}>
      <Heading
        title="Verify your identity"
        body="We use your NIN and BVN only to confirm it is really you. It takes about 2 minutes."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Access title="Basic access" tag="You have this now" items={u.basic} />
        <Access title="Full access" tag="After you verify" items={u.full} accent />
      </div>
      <Checkbox
        checked={agree}
        onChange={(e) => setAgree(e.target.checked)}
        label="I agree that TrustLayer can check my NIN with NIMC and my BVN with NIBSS to confirm my identity."
      />
      <Button disabled={!agree} onClick={() => router.push(`${base(product)}/nin`)}>
        Continue
      </Button>
      <TextLink href={home(product)}>Do this later</TextLink>
    </AuthShell>
  );
}

function Access({
  title,
  tag,
  items,
  accent,
}: {
  title: string;
  tag: string;
  items: string[];
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border p-4',
        accent
          ? 'border-brand-accent bg-brand-accent-subtle/40'
          : 'border-border-subtle bg-surface-primary',
      )}
    >
      <div>
        <p className="text-sm font-semibold text-text-primary">{title}</p>
        <p className="text-xs text-text-muted">{tag}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((x) => (
          <li key={x} className="flex gap-2 text-[13px] text-text-secondary">
            {accent ? (
              <Lock size={14} className="mt-0.5 shrink-0 text-brand-accent" />
            ) : (
              <CircleCheck size={14} className="mt-0.5 shrink-0 text-status-success" />
            )}
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One 11-digit number input (WV2 NIN, WV4 BVN). */
function NumberStep({
  product,
  step,
  label,
  title,
  body,
  field,
  hint,
  submit,
}: {
  product: Product;
  step: number;
  label: string;
  title: string;
  body: string;
  field: string;
  hint: string;
  submit: (v: string) => Promise<unknown>;
}) {
  const router = useRouter();
  useRequireSession(product);
  const [v, setV] = useState('');
  const [tried, setTried] = useState(false);
  const go = useMutation({
    mutationFn: () => submit(v),
    onError: (e) => {
      if (isUnavailable(e)) fail(router, product);
    },
  });
  const notFound = go.isError && isStatus(go.error, 404);
  return (
    <AuthShell
      product={product}
      panel="identity"
      back={`${base(product)}${step === 1 ? '' : '/confirm'}`}
    >
      <Steps step={step} label={label} />
      <Heading title={title} body={body} />
      {notFound && (
        <Banner tone="danger" title={`We could not find this ${field}`}>
          Check the 11 digits and try again. Nothing was saved.
        </Banner>
      )}
      {go.isError && !notFound && !isUnavailable(go.error) && (
        <Banner tone="danger">{errorMessage(go.error)}</Banner>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (/^\d{11}$/.test(v)) go.mutate();
        }}
      >
        <Field
          label={field}
          htmlFor="num"
          hint={hint}
          error={tried && !/^\d{11}$/.test(v) ? `${field} has 11 digits` : null}
        >
          <Input
            id="num"
            inputMode="numeric"
            autoComplete="off"
            placeholder="00000000000"
            maxLength={11}
            invalid={notFound}
            value={v}
            onChange={(e) => {
              setV(e.target.value.replace(/\D/g, '').slice(0, 11));
              go.reset();
            }}
            className="tracking-[0.2em]"
          />
        </Field>
        <Button type="submit" loading={go.isPending}>
          Continue
        </Button>
      </form>
      <p className="flex items-center justify-center gap-1.5 text-xs text-text-muted">
        <ShieldCheck size={14} /> Encrypted. We never show your full number to anyone.
      </p>
    </AuthShell>
  );
}

/** WV2 / WHV2 NIN */
export function NinStep({ product }: { product: Product }) {
  const router = useRouter();
  return (
    <NumberStep
      product={product}
      step={1}
      label="NIN"
      title="Enter your NIN"
      body="Your National Identification Number has 11 digits."
      field="NIN"
      hint="Forgot it? Dial *346# from the phone linked to your NIN."
      submit={async (nin) => {
        const r = await api.identity.lookupNin(nin);
        flow.set({ nin: r });
        router.push(`${base(product)}/confirm`);
      }}
    />
  );
}

/** WV3 Confirm it is you */
export function ConfirmStep({ product }: { product: Product }) {
  const router = useRouter();
  useRequireSession(product);
  const [d] = useState(() => flow.get().nin);
  const go = useMutation({
    mutationFn: (yes: boolean) => api.identity.confirmNin(yes),
    onSuccess: (_r, yes) => router.push(yes ? `${base(product)}/bvn` : `${base(product)}/nin`),
    onError: (e) => {
      if (isUnavailable(e)) fail(router, product);
    },
  });
  if (!d) {
    return (
      <AuthShell product={product} panel="identity" back={`${base(product)}/nin`}>
        <Heading title="Enter your NIN first" />
        <Link href={`${base(product)}/nin`} className={buttonClass('primary')}>
          Enter my NIN
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell product={product} panel="identity" back={`${base(product)}/nin`}>
      <Steps step={2} label="Confirm" />
      <Heading
        title="Is this you?"
        body="These details come from your NIN record. Some are hidden for your safety."
      />
      <dl className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface-primary">
        {[
          ['Name', d.name],
          ['Date of birth', d.dateOfBirth],
          ['Phone', d.phoneMasked],
        ].map(([k, val]) => (
          <div key={k} className="flex items-center justify-between px-5 py-4 text-sm">
            <dt className="text-text-secondary">{k}</dt>
            <dd className="font-semibold text-text-primary">{val}</dd>
          </div>
        ))}
      </dl>
      {go.isError && !isUnavailable(go.error) && (
        <Banner tone="danger">{errorMessage(go.error)}</Banner>
      )}
      <Button loading={go.isPending && go.variables} onClick={() => go.mutate(true)}>
        Yes, this is me
      </Button>
      <Button variant="outline" disabled={go.isPending} onClick={() => go.mutate(false)}>
        This is not me
      </Button>
    </AuthShell>
  );
}

/** WV4 / WHV4 BVN */
export function BvnStep({ product }: { product: Product }) {
  const router = useRouter();
  return (
    <NumberStep
      product={product}
      step={3}
      label="BVN"
      title="Enter your BVN"
      body="Your Bank Verification Number has 11 digits. We send a code to the phone linked to it."
      field="BVN"
      hint="Forgot it? Dial *565*0# from the phone linked to your bank account."
      submit={async (bvn) => {
        const r = await api.identity.startBvn(bvn);
        flow.set({ bvnPhone: r.phoneMasked });
        router.push(`${base(product)}/code`);
      }}
    />
  );
}

/** WV5 / WV5-a Code sent to the BVN phone */
export function BvnCodeStep({ product }: { product: Product }) {
  const router = useRouter();
  const qc = useQueryClient();
  useRequireSession(product);
  return (
    <CodeStep
      product={product}
      panel="identity"
      back={`${base(product)}/bvn`}
      top={<Steps step={4} label="Code" />}
      title="Enter the code"
      body={(f) =>
        `We sent a 6-digit code to the phone linked to your BVN (${f.bvnPhone ?? 'on file'}).`
      }
      resend={async () => {
        throw new Error('Enter your BVN again to get a new code.');
      }}
      onVerify={async (code) => {
        try {
          const s = await api.identity.verifyBvn(code);
          qc.setQueryData(['identity'], s);
          router.replace(`${base(product)}/${s.access === 'in_review' ? 'review' : 'done'}`);
        } catch (e) {
          if (isUnavailable(e)) return fail(router, product);
          throw e;
        }
      }}
    />
  );
}

function Result({
  product,
  icon,
  tone,
  title,
  body,
  primary,
  secondary,
}: {
  product: Product;
  icon: React.ReactNode;
  tone: 'success' | 'warning' | 'danger';
  title: string;
  body: React.ReactNode;
  primary: [string, string];
  secondary?: [string, string];
}) {
  return (
    <AuthShell product={product} panel="identity">
      <span
        className={cn(
          'flex size-14 items-center justify-center rounded-2xl',
          tone === 'success' && 'bg-brand-accent-subtle text-brand-accent',
          tone === 'warning' && 'bg-status-warning/15 text-status-warning',
          tone === 'danger' && 'bg-status-danger/10 text-status-danger',
        )}
      >
        {icon}
      </span>
      <Heading title={title} body={body} />
      <Link href={primary[1]} className={buttonClass('primary')}>
        {primary[0]}
      </Link>
      {secondary && (
        <Link href={secondary[1]} className={buttonClass('ghost')}>
          {secondary[0]}
        </Link>
      )}
    </AuthShell>
  );
}

/** WV6 / WHV6 Verified */
export function VerifiedStep({ product }: { product: Product }) {
  useRequireSession(product);
  const [next] = useState(() => after(product));
  const health = product === 'health' && next !== home(product);
  return (
    <Result
      product={product}
      icon={<CircleCheck size={28} />}
      tone="success"
      title="You are verified"
      body={
        product === 'credit'
          ? 'Full access is on. You can now run an analysis and share your profile with a lender.'
          : 'Full access is on. You can now apply for financing and accept offers.'
      }
      primary={[health ? 'Continue to my request' : 'Go to my dashboard', next]}
    />
  );
}

/** WV7 Pending review */
export function ReviewStep({ product }: { product: Product }) {
  useRequireSession(product);
  return (
    <Result
      product={product}
      icon={<Clock3 size={28} />}
      tone="warning"
      title="We are checking your details"
      body="Some details did not match exactly, so a person is reviewing them. This usually takes under 24 hours. We will send you a message when it is done. You keep basic access meanwhile."
      primary={['Go to my dashboard', home(product)]}
    />
  );
}

/** WV8 Service unavailable */
export function UnavailableStep({ product }: { product: Product }) {
  useRequireSession(product);
  const [ref] = useState(() => flow.get().failRef ?? 'VF-0000');
  return (
    <Result
      product={product}
      icon={<ServerCrash size={28} />}
      tone="danger"
      title="We could not reach the check"
      body={
        <>
          The verification service did not respond. Nothing was saved and you were not charged. Try
          again in a few minutes. Reference{' '}
          <span className="font-semibold text-text-primary">{ref}</span>
        </>
      }
      primary={['Try again', `${base(product)}/nin`]}
      secondary={['Do this later', home(product)]}
    />
  );
}
