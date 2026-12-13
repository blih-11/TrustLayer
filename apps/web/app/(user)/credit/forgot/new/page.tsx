'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button, Field } from '@trustlayer/ui-web';
import { api, errorMessage, flow } from '../../../../../lib/user/api';
import {
  AuthShell,
  Heading,
  PasswordChecks,
  PasswordInput,
  passwordOk,
} from '../../../../../lib/user/ui';

/** WO9 Reset: new password */
export default function NewPassword() {
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      api.auth.resetPassword({ setupToken: flow.get().setupToken ?? '', password: pw }),
    onSuccess: () => {
      flow.clear();
      router.replace('/credit/forgot/done');
    },
  });
  const mismatch = tried && again !== pw;
  return (
    <AuthShell product="credit">
      <Heading title="Choose a new password" body="You will be signed out on your other devices." />
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (passwordOk(pw) && again === pw) save.mutate();
        }}
      >
        <Field
          label="New password"
          htmlFor="pw"
          error={
            tried && !passwordOk(pw)
              ? 'Use at least 10 characters with a number and a symbol'
              : null
          }
        >
          <PasswordInput id="pw" autoComplete="new-password" value={pw} onChange={setPw} />
        </Field>
        <PasswordChecks value={pw} />
        <Field
          label="Confirm password"
          htmlFor="pw2"
          error={mismatch ? 'The passwords do not match' : null}
        >
          <PasswordInput
            id="pw2"
            autoComplete="new-password"
            value={again}
            invalid={mismatch}
            onChange={setAgain}
          />
        </Field>
        <Button type="submit" loading={save.isPending}>
          Save password
        </Button>
      </form>
    </AuthShell>
  );
}
