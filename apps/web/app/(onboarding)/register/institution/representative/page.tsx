'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import type { Representative } from '@trustlayer/types';
import { Banner, Button, Checkbox, Field, Input, Select, buttonClass } from '@trustlayer/ui-web';
import { onboardingApi } from '../../../../../lib/onboarding/api';
import {
  Loading,
  OnboardingShell,
  Panel,
  StepHeading,
  useAction,
  useOnboarding,
  useStatusRedirect,
} from '../../../../../lib/onboarding/ui';

const empty: Representative = {
  fullName: '',
  role: '',
  email: '',
  phone: '',
  idType: '',
  idNumber: '',
  idFileName: null,
  confirmedAuthority: false,
};

/** IO3 Authorised representative */
export default function RepresentativePage() {
  const router = useRouter();
  const { app, error } = useOnboarding('institution');
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run } = useAction();
  const [r, setR] = useState<Representative>(empty);
  const [tried, setTried] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (app && loaded !== app.id) {
    setLoaded(app.id);
    if (app.representative) setR({ ...empty, ...app.representative });
  }
  const set = (k: keyof Representative) => (e: { target: { value: string } }) =>
    setR({ ...r, [k]: e.target.value });
  const req = (v?: string | null) => (tried && !v?.trim() ? 'Required' : null);
  const emailBad = !!r.email && !/^\S+@\S+\.\S+$/.test(r.email);
  const phoneBad = !!r.phone && r.phone.replace(/\D/g, '').length < 10;
  const valid =
    [r.fullName, r.role, r.email, r.phone, r.idType, r.idNumber, r.idFileName].every((v) =>
      v?.trim(),
    ) &&
    !emailBad &&
    !phoneBad &&
    !!r.confirmedAuthority;

  return (
    <OnboardingShell
      kind="institution"
      states={['done', 'done', 'current']}
      art="agreement"
      caption="Only authorised people can act for the institution."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 3 of 5"
            title="Who acts for your institution?"
            body="We verify the authorised representative before your institution can request assessments."
          />
          <Panel>
            <form
              className="grid gap-5 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setTried(true);
                if (!valid) return;
                const a = await run('next', () =>
                  onboardingApi.update(app.id, { representative: r }),
                );
                if (a) router.push('/register/institution/plan');
              }}
            >
              <Field label="Full name" htmlFor="fn" error={req(r.fullName)}>
                <Input
                  id="fn"
                  autoComplete="name"
                  placeholder="Representative full name"
                  value={r.fullName}
                  onChange={set('fullName')}
                />
              </Field>
              <Field label="Role at the institution" htmlFor="ro" error={req(r.role)}>
                <Input
                  id="ro"
                  placeholder="e.g. Head of credit"
                  value={r.role}
                  onChange={set('role')}
                />
              </Field>
              <Field
                label="Work email"
                htmlFor="em"
                error={req(r.email) ?? (tried && emailBad ? 'Enter a valid email' : null)}
              >
                <Input
                  id="em"
                  type="email"
                  placeholder="name@institution.com"
                  value={r.email}
                  onChange={set('email')}
                />
              </Field>
              <Field
                label="Phone number"
                htmlFor="ph"
                hint="Used for OTP verification"
                error={req(r.phone) ?? (tried && phoneBad ? 'Enter a valid phone number' : null)}
              >
                <Input
                  id="ph"
                  type="tel"
                  placeholder="+234 801 234 5678"
                  value={r.phone}
                  onChange={set('phone')}
                />
              </Field>
              <Field label="ID type" htmlFor="idt" error={req(r.idType)}>
                <Select id="idt" value={r.idType} onChange={set('idType')}>
                  <option value="">Select ID type</option>
                  <option>National ID (NIN slip or card)</option>
                  <option>International passport</option>
                  <option>Driver’s licence</option>
                  <option>Voter’s card</option>
                </Select>
              </Field>
              <Field label="ID number" htmlFor="idn" error={req(r.idNumber)}>
                <Input
                  id="idn"
                  placeholder="Enter ID number"
                  value={r.idNumber}
                  onChange={set('idNumber')}
                />
              </Field>
              <label
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-dashed px-4 py-7 text-center hover:bg-background-primary sm:col-span-2 ${tried && !r.idFileName ? 'border-status-danger' : 'border-border-default'}`}
              >
                <Upload size={18} className="text-brand-accent" />
                <span className="text-sm font-medium text-text-primary">
                  {r.idFileName ?? 'Upload a photo of the ID, or browse'}
                </span>
                <span className="text-xs text-text-muted">PDF, PNG or JPG · up to 10 MB</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && f.size <= 10 * 1024 * 1024) setR({ ...r, idFileName: f.name });
                  }}
                />
              </label>
              <div className="sm:col-span-2">
                <Checkbox
                  label="I confirm I am authorised to act for this institution"
                  checked={!!r.confirmedAuthority}
                  onChange={(e) => setR({ ...r, confirmedAuthority: e.target.checked })}
                />
              </div>
              {(actionError || (tried && !valid)) && (
                <div className="sm:col-span-2">
                  <Banner tone={actionError ? 'danger' : 'warning'}>
                    {actionError ??
                      'Fill in the highlighted fields, upload the ID and confirm you are authorised.'}
                  </Banner>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 pt-2 sm:col-span-2">
                <Link href="/register/institution/documents" className={buttonClass('outline')}>
                  Back
                </Link>
                <Button type="submit" loading={busy === 'next'}>
                  Continue to plan
                </Button>
              </div>
            </form>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}
