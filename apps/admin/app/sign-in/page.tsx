'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { mockAdminAccounts } from '@trustlayer/api-client';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { adminApi, errorMessage } from '../../lib/api';
import { useAdminSession } from '../../lib/session';

/** AD0 Staff sign in · AD0-a Two-step verification */
function SignIn() {
  const { signIn } = useAdminSession();
  const expired = useSearchParams().get('expired') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<{ id: string; hint: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const demo = process.env.NEXT_PUBLIC_USE_MOCKS !== 'false';
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-background-primary p-4">
      <form
        className="flex w-full max-w-md flex-col gap-5 rounded-card border border-border-subtle bg-surface-primary p-8 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (!challenge)
            run(async () => {
              const c = await adminApi.login(email.trim(), password);
              setChallenge({ id: c.challengeId, hint: c.hint });
            });
          else run(() => signIn(challenge.id, code.trim()));
        }}
      >
        <p className="text-xl font-bold tracking-tight">
          Trustlayer <span className="font-normal text-brand-accent">Admin</span>
        </p>
        {!challenge ? (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-lg font-semibold">Staff sign in</h1>
              <p className="text-sm text-text-secondary">
                For TrustLayer staff only. Every action in the console is recorded in the audit log.
              </p>
            </div>
            {expired && (
              <Banner tone="warning" title="Your session ended">
                Sign in again to continue.
              </Banner>
            )}
            {error && <Banner tone="danger">{error}</Banner>}
            <Field label="Work email" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@trustlayer.example"
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" loading={busy} disabled={!email || !password}>
              Continue
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-lg font-semibold">Two-step verification</h1>
              <p className="text-sm text-text-secondary">{challenge.hint}</p>
            </div>
            {error && <Banner tone="danger">{error}</Banner>}
            <Field label="6-digit code" htmlFor="code">
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="text-center font-mono text-lg tracking-[0.5em]"
              />
            </Field>
            <Button type="submit" loading={busy} disabled={code.length !== 6}>
              Verify and sign in
            </Button>
            <Button
              variant="ghost"
              onClick={() => (setChallenge(null), setCode(''), setError(null))}
            >
              Use a different account
            </Button>
          </>
        )}
        {demo && (
          <details className="rounded-lg bg-background-secondary p-3 text-xs text-text-secondary">
            <summary className="cursor-pointer font-medium">Demo accounts</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {(['operations', 'risk_finance', 'super_admin'] as const).map((r) => (
                <li key={r}>
                  <button
                    type="button"
                    className="text-brand-accent hover:underline"
                    onClick={() => (
                      setEmail(mockAdminAccounts[r]),
                      setPassword(mockAdminAccounts.password)
                    )}
                  >
                    {mockAdminAccounts[r]}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2">{`Password: ${mockAdminAccounts.password} · Code: ${mockAdminAccounts.code}`}</p>
          </details>
        )}
      </form>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
