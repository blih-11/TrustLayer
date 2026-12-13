'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { mockLenderAccounts } from '@trustlayer/api-client';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { errorMessage } from '../../../../lib/lender/api';
import { useLenderSession } from '../../../../lib/lender/session';

/** LD0 Lender sign in · LD15 session timed out */
function SignIn() {
  const { signIn } = useLenderSession();
  const params = useSearchParams();
  const expired = params.get('expired') === '1';
  const registered = params.get('registered') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const demo = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';
  return (
    <main className="flex min-h-screen items-center justify-center bg-background-primary p-4">
      <form
        className="flex w-full max-w-md flex-col gap-5 rounded-card border border-border-subtle bg-surface-primary p-8 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault();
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
          Trustlayer <span className="font-normal text-brand-accent">Credit</span>
        </p>
        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-semibold">
            {expired ? 'Your session timed out' : 'Lender sign in'}
          </h1>
          <p className="text-sm text-text-secondary">
            {expired
              ? 'For your borrowers’ security, we sign you out after a period of inactivity. Sign in to continue where you left off.'
              : 'Use your institution work email. What you can see depends on your role.'}
          </p>
        </div>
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
            placeholder="name@institution.example"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={busy} disabled={!email || !password}>
          Sign in
        </Button>
        <p className="text-center text-sm text-text-secondary">
          Need access? Ask your institutional administrator.
        </p>
        {demo && (
          <details className="rounded-lg bg-background-secondary p-3 text-xs text-text-secondary">
            <summary className="cursor-pointer font-medium">Demo accounts</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {(['administrator', 'credit_analyst', 'api_administrator'] as const).map((r) => (
                <li key={r}>
                  <button
                    type="button"
                    className="text-brand-accent hover:underline"
                    onClick={() => {
                      setEmail(mockLenderAccounts[r]);
                      setPassword(mockLenderAccounts.password);
                    }}
                  >
                    {mockLenderAccounts[r]}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2">{`Password: ${mockLenderAccounts.password}`}</p>
          </details>
        )}
        <p className="text-center text-sm text-text-secondary">
          <a
            href="/register/institution"
            className="font-semibold text-brand-accent hover:underline"
          >
            New to TrustLayer? Register your institution
          </a>
        </p>
      </form>
    </main>
  );
}

export default function LenderSignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
