'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { errorMessage } from '../../../../lib/hospital/api';
import { useHospitalSession } from '../../../../lib/hospital/session';
import { mockHospitalAccounts } from '@trustlayer/api-client';

/** HP0 Hospital sign in */
export default function HospitalSignInPage() {
  return (
    <Suspense>
      <HospitalSignIn />
    </Suspense>
  );
}

function HospitalSignIn() {
  const { signIn } = useHospitalSession();
  const params = useSearchParams();
  const expired = params.get('expired') === '1';
  const registered = params.get('registered') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const short = password.length > 0 && password.length < 10;
  const demo = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-primary p-4">
      <form
        className="flex w-full max-w-md flex-col gap-5 rounded-card border border-border-subtle bg-surface-primary p-8 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (short) return;
          setBusy(true);
          setError(null);
          try {
            await signIn(email.trim(), password);
          } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
      >
        <p className="text-xl font-bold tracking-tight">
          Trustlayer <span className="font-normal text-brand-accent">Healthcare</span>
        </p>
        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-semibold">Hospital sign in</h1>
          <p className="text-sm text-text-secondary">
            Use your hospital work email. What you can see depends on your assigned role.
          </p>
        </div>
        {expired && (
          <Banner tone="warning" title="Your session ended">
            Sign in again to continue where you left off.
          </Banner>
        )}
        {registered && (
          <Banner tone="success" title="Your account is active">
            Sign in with the work email you registered.
          </Banner>
        )}
        {error && <Banner tone="danger">{error}</Banner>}
        <Field label="Work email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            placeholder="name@hospital.example"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          hint="At least 10 characters"
          error={short ? 'Use at least 10 characters.' : null}
        >
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            invalid={short}
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={busy} disabled={!email || !password}>
          Sign in
        </Button>
        <p className="text-center text-sm text-text-secondary">
          Need help? Contact your hospital administrator.
        </p>
        {demo && (
          <details className="rounded-lg bg-background-secondary p-3 text-xs text-text-secondary">
            <summary className="cursor-pointer font-medium">Demo accounts</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {(['administrator', 'finance_officer', 'front_desk', 'medical_staff'] as const).map(
                (r) => (
                  <li key={r}>
                    <button
                      type="button"
                      className="text-brand-accent hover:underline"
                      onClick={() => {
                        setEmail(mockHospitalAccounts[r]);
                        setPassword(mockHospitalAccounts.password);
                      }}
                    >
                      {mockHospitalAccounts[r]}
                    </button>
                  </li>
                ),
              )}
            </ul>
            <p className="mt-2">{`Password: ${mockHospitalAccounts.password}`}</p>
          </details>
        )}
        <p className="text-center text-sm text-text-secondary">
          <a href="/register/hospital" className="font-semibold text-brand-accent hover:underline">
            New to TrustLayer? Register your hospital
          </a>
        </p>
      </form>
    </main>
  );
}
