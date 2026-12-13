'use client';
import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button } from '@trustlayer/ui-web';
import { api, errorMessage, flow, type Flow } from './api';
import { AuthShell, CodeInput, Heading, Resend, type Product } from './ui';

/** One-time code page (WO1-b, WO3, WO8, WH3, WV5). */
export function CodeStep({
  product,
  panel,
  back,
  top,
  title,
  body,
  action = 'Verify',
  onVerify,
  resend,
  below,
}: {
  product: Product;
  panel?: 'identity';
  back: string;
  top?: ReactNode;
  title: string;
  body: (f: Flow) => ReactNode;
  action?: string;
  onVerify: (code: string, f: Flow) => Promise<unknown>;
  /** Defaults to sending the code to the contact in the flow again. */
  resend?: () => Promise<unknown>;
  below?: ReactNode;
}) {
  const [f] = useState(flow.get);
  const [code, setCode] = useState('');
  const verify = useMutation({ mutationFn: (c: string) => onVerify(c, f) });
  const again = useMutation({
    mutationFn: () =>
      resend ? resend() : api.auth.register(f.email ? { email: f.email } : { phone: f.phone! }),
  });
  return (
    <AuthShell product={product} panel={panel} back={back}>
      {top}
      <Heading title={title} body={body(f)} />
      {verify.isError && (
        <Banner tone="danger">
          {errorMessage(verify.error) === 'Invalid or expired code'
            ? 'That code is not right or has expired. Check it, or request a new one.'
            : errorMessage(verify.error)}
        </Banner>
      )}
      {again.isSuccess && <Banner tone="success">We sent a new code.</Banner>}
      {again.isError && <Banner tone="warning">{(again.error as Error).message}</Banner>}
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) verify.mutate(code);
        }}
      >
        <CodeInput
          value={code}
          invalid={verify.isError}
          onChange={(v) => {
            setCode(v);
            verify.reset();
          }}
          onComplete={(v) => verify.mutate(v)}
        />
        <Button type="submit" disabled={code.length < 6} loading={verify.isPending}>
          {action}
        </Button>
      </form>
      <Resend onResend={() => again.mutate()} />
      {below}
    </AuthShell>
  );
}
