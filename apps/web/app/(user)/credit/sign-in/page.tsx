'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import {
  api,
  errorMessage,
  flow,
  isEmail,
  isStatus,
  maskEmail,
  maskPhone,
  toE164,
} from '../../../../lib/user/api';
import { startSession } from '../../../../lib/user/auth';
import { AuthShell, Heading, PasswordInput, TextLink } from '../../../../lib/user/ui';

const contactOf = (v: string) =>
  isEmail(v) ? { email: v.trim().toLowerCase() } : toE164(v) ? { phone: toE164(v)! } : null;

/** WO1 Sign in · WO1-a Wrong credentials */
export default function CreditSignIn() {
  const router = useRouter();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [tried, setTried] = useState(false);
  const contact = contactOf(id);

  const login = useMutation({
    mutationFn: async () => {
      const r = await api.auth.passwordLogin({ ...contact!, password: pw });
      await startSession(r.setupToken);
    },
    onSuccess: () => router.replace('/credit'),
  });
  const code = useMutation({
    mutationFn: () => api.auth.register(contact!),
    onSuccess: () => {
      flow.set({
        ...contact!,
        masked: contact!.email ? maskEmail(contact!.email) : maskPhone(contact!.phone!),
      });
      router.push('/credit/sign-in/code');
    },
  });

  const wrong = login.isError && isStatus(login.error, 401);
  return (
    <AuthShell product="credit">
      <Heading title="Welcome back" body="Sign in to your Trustlayer Credit profile." />
      {wrong && (
        <Banner tone="danger">
          That email or password is not right. After 5 wrong tries we lock sign-in for 15 minutes.
        </Banner>
      )}
      {login.isError && !wrong && <Banner tone="danger">{errorMessage(login.error)}</Banner>}
      {code.isError && <Banner tone="danger">{errorMessage(code.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (contact && pw) login.mutate();
        }}
      >
        <Field
          label="Email or phone"
          htmlFor="id"
          error={tried && !contact ? 'Enter your email or a Nigerian mobile number' : null}
        >
          <Input
            id="id"
            autoComplete="username"
            placeholder="adaeze@example.com"
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              login.reset();
            }}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="pw"
          error={wrong ? 'Check your password' : tried && !pw ? 'Enter your password' : null}
        >
          <PasswordInput
            id="pw"
            value={pw}
            invalid={wrong}
            onChange={(v) => {
              setPw(v);
              login.reset();
            }}
          />
        </Field>
        <TextLink href="/credit/forgot">
          <span className="block text-left">Forgot password?</span>
        </TextLink>
        <Button type="submit" loading={login.isPending}>
          Sign in
        </Button>
      </form>
      <div className="flex flex-col gap-3">
        <TextLink
          onClick={() => {
            setTried(true);
            if (contact) code.mutate();
          }}
        >
          {code.isPending ? 'Sending code…' : 'Sign in with a one-time code instead'}
        </TextLink>
        <TextLink href="/credit/sign-up">New here? Create your financial profile</TextLink>
      </div>
    </AuthShell>
  );
}
