'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { api, errorMessage, flow, isEmail, toE164 } from '../../../../lib/user/api';
import { signUp } from '../../../../lib/user/auth';
import {
  AuthShell,
  Heading,
  PasswordChecks,
  PasswordInput,
  StepBar,
  TextLink,
  passwordOk,
} from '../../../../lib/user/ui';

/** WO2 Create profile: account */
export default function CreditSignUp() {
  const router = useRouter();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [tried, setTried] = useState(false);
  const phone = toE164(f.phone);
  const err = {
    name: tried && f.name.trim().split(/\s+/).length < 2 ? 'Enter your first and last name' : null,
    email: tried && !isEmail(f.email) ? 'Enter a valid email' : null,
    phone: tried && !phone ? 'Enter a Nigerian mobile number' : null,
    password:
      tried && !passwordOk(f.password)
        ? 'Use at least 10 characters with a number and a symbol'
        : null,
  };
  const valid = !Object.values({
    a: f.name.trim().split(/\s+/).length < 2,
    b: !isEmail(f.email),
    c: !phone,
    d: !passwordOk(f.password),
  }).some(Boolean);

  const create = useMutation({
    mutationFn: () => api.auth.register({ phone: phone!, password: f.password }),
    onSuccess: () => {
      signUp.password = f.password;
      flow.set({ phone: phone!, email: f.email.trim().toLowerCase(), fullName: f.name.trim() });
      router.push('/credit/sign-up/verify');
    },
  });

  return (
    <AuthShell product="credit" back="/credit/sign-in">
      <StepBar step={1} of={5} label="Create account" />
      <Heading
        title="Create your profile"
        body="Start with the basics. You choose what to share next."
      />
      {create.isError && <Banner tone="danger">{errorMessage(create.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (valid) create.mutate();
        }}
      >
        <Field label="Full name" htmlFor="name" error={err.name}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Adaeze Okafor"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <Field label="Email" htmlFor="email" error={err.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="adaeze@example.com"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </Field>
        <Field label="Phone" htmlFor="phone" hint="We send a code to confirm it" error={err.phone}>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+234 800 000 0000"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </Field>
        <Field label="Password" htmlFor="pw" error={err.password}>
          <PasswordInput
            id="pw"
            autoComplete="new-password"
            value={f.password}
            onChange={(v) => setF({ ...f, password: v })}
          />
        </Field>
        <PasswordChecks value={f.password} />
        <Button type="submit" loading={create.isPending}>
          Continue
        </Button>
      </form>
      <TextLink href="/credit/sign-in">Already have a profile? Sign in</TextLink>
    </AuthShell>
  );
}
