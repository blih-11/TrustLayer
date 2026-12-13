'use client';
import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { api, errorMessage, flow, maskPhone, toE164 } from './api';
import { AuthShell, Heading } from './ui';

/** WH2 / WH5 phone number → code */
export function PhoneStep({
  back,
  top,
  title,
  body,
  next,
  action = 'Send code',
  below,
}: {
  back: string;
  top?: ReactNode;
  title: string;
  body: string;
  next: string;
  action?: string;
  below?: ReactNode;
}) {
  const router = useRouter();
  const [v, setV] = useState('');
  const [tried, setTried] = useState(false);
  const phone = toE164(v);
  const send = useMutation({
    mutationFn: () => api.auth.register({ phone: phone! }),
    onSuccess: () => {
      flow.set({ phone: phone!, email: undefined, masked: maskPhone(phone!) });
      router.push(next);
    },
  });
  return (
    <AuthShell product="health" back={back}>
      {top}
      <Heading title={title} body={body} />
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (phone) send.mutate();
        }}
      >
        <Field
          label="Phone number"
          htmlFor="phone"
          error={tried && !phone ? 'Enter a Nigerian mobile number' : null}
        >
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+234 800 000 0000"
            value={v}
            onChange={(e) => setV(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={send.isPending}>
          {action}
        </Button>
      </form>
      {below}
    </AuthShell>
  );
}
