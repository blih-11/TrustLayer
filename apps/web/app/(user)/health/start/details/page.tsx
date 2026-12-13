'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Banner, Button, Field, Input } from '@trustlayer/ui-web';
import { api, errorMessage, flow, isEmail } from '../../../../../lib/user/api';
import { useRequireSession } from '../../../../../lib/user/auth';
import { AuthShell, Heading, StepBar } from '../../../../../lib/user/ui';

const adult = (dob: string) => {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return false;
  const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  return age >= 18 && age < 120;
};

/** WH4 Basic details */
export default function Details() {
  const router = useRouter();
  useRequireSession('health');
  const [f, setF] = useState({ name: '', dob: '', email: '' });
  const [tried, setTried] = useState(false);
  const parts = f.name.trim().split(/\s+/);
  const err = {
    name: parts.length < 2 ? 'Enter your first and last name' : null,
    dob: !adult(f.dob) ? 'You need to be 18 or older' : null,
    email: f.email && !isEmail(f.email) ? 'Enter a valid email' : null,
  };
  const save = useMutation({
    mutationFn: async () => {
      await api.me.updateProfile({
        firstName: parts[0]!,
        lastName: parts.slice(1).join(' '),
        dateOfBirth: f.dob,
        ...(f.email ? { email: f.email.trim().toLowerCase() } : {}),
      });
      const ref = flow.get().reference;
      if (ref) await api.health.claimRequest(ref);
    },
    onSuccess: () => router.replace('/health'),
  });
  return (
    <AuthShell product="health">
      <StepBar step={3} of={3} label="Your details" />
      <Heading
        title="A few details"
        body="Use your name as it appears on your NIN, so we can verify you later."
      />
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (!Object.values(err).some(Boolean)) save.mutate();
        }}
      >
        <Field label="Full name" htmlFor="name" error={tried ? err.name : null}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Adaeze Okafor"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <Field label="Date of birth" htmlFor="dob" error={tried ? err.dob : null}>
          <Input
            id="dob"
            type="date"
            autoComplete="bday"
            value={f.dob}
            onChange={(e) => setF({ ...f, dob: e.target.value })}
          />
        </Field>
        <Field
          label="Email (optional)"
          htmlFor="email"
          hint="For receipts and repayment reminders"
          error={tried ? err.email : null}
        >
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </Field>
        <Button type="submit" loading={save.isPending}>
          Continue to my request
        </Button>
      </form>
    </AuthShell>
  );
}
