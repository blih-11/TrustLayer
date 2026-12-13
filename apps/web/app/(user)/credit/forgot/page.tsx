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
  maskEmail,
  maskPhone,
  toE164,
} from '../../../../lib/user/api';
import { AuthShell, Heading, TextLink } from '../../../../lib/user/ui';

/** WO7 Forgot password */
export default function Forgot() {
  const router = useRouter();
  const [id, setId] = useState('');
  const [tried, setTried] = useState(false);
  const contact = isEmail(id)
    ? { email: id.trim().toLowerCase() }
    : toE164(id)
      ? { phone: toE164(id)! }
      : null;
  const send = useMutation({
    mutationFn: () => api.auth.forgotPassword(contact!),
    onSuccess: () => {
      flow.set({
        ...contact!,
        masked: contact!.email ? maskEmail(contact!.email) : maskPhone(contact!.phone!),
      });
      router.push('/credit/forgot/code');
    },
  });
  return (
    <AuthShell product="credit" back="/credit/sign-in">
      <Heading
        title="Reset your password"
        body="Enter the email or phone on your profile. We will send you a code."
      />
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (contact) send.mutate();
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
            value={id}
            onChange={(e) => setId(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={send.isPending}>
          Send code
        </Button>
      </form>
      <TextLink href="/credit/sign-in">Back to sign in</TextLink>
    </AuthShell>
  );
}
