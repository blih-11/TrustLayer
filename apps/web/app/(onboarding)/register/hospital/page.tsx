'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { OrgDetails, Representative } from '@trustlayer/types';
import { Banner, Button, Field, Input, Select } from '@trustlayer/ui-web';
import { onboardingApi } from '../../../../lib/onboarding/api';
import {
  Loading,
  OnboardingShell,
  Panel,
  StepHeading,
  useAction,
  useOnboarding,
  useStatusRedirect,
} from '../../../../lib/onboarding/ui';

const CATEGORIES = [
  'General hospital',
  'Specialist hospital',
  'Clinic',
  'Diagnostic centre',
  'Maternity and children',
  'Dental',
  'Eye care',
];

const emptyDetails: OrgDetails = {
  registeredName: '',
  tradingName: '',
  category: '',
  cacNumber: '',
  address: '',
  branches: 1,
  licenceNumber: '',
};
const emptyRep: Representative = { fullName: '', role: '', email: '', phone: '' };

/** HO1 Hospital details */
export default function HospitalDetailsPage() {
  const router = useRouter();
  const { app, error } = useOnboarding('hospital');
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run } = useAction();
  const [d, setD] = useState<OrgDetails>(emptyDetails);
  const [r, setR] = useState<Representative>(emptyRep);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);

  const [loaded, setLoaded] = useState<string | null>(null);
  if (app && loaded !== app.id) {
    setLoaded(app.id);
    if (app.details) setD({ ...emptyDetails, ...app.details });
    if (app.representative) setR({ ...emptyRep, ...app.representative });
  }

  const req = (v: string) => (tried && !v.trim() ? 'Required' : null);
  const email = tried && r.email && !/^\S+@\S+\.\S+$/.test(r.email) ? 'Enter a valid email' : null;
  const phone =
    tried && r.phone && r.phone.replace(/\D/g, '').length < 10
      ? 'Enter a valid phone number'
      : null;
  const valid =
    [d.registeredName, d.category, d.cacNumber, d.address, d.licenceNumber ?? ''].every((v) =>
      v.trim(),
    ) &&
    [r.fullName, r.role, r.email, r.phone].every((v) => v.trim()) &&
    /^\S+@\S+\.\S+$/.test(r.email) &&
    r.phone.replace(/\D/g, '').length >= 10;

  const save = async (next: boolean) => {
    if (!app) return;
    if (next) {
      setTried(true);
      if (!valid) return;
    }
    const a = await run(next ? 'next' : 'draft', () =>
      onboardingApi.update(app.id, { details: d, representative: r }),
    );
    if (!a) return;
    if (next) router.push('/register/hospital/documents');
    else setSaved(true);
  };

  return (
    <OnboardingShell
      kind="hospital"
      states={['current']}
      art="hospital"
      caption="Verified facilities only. Reviewed by TrustLayer compliance."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 1 of 5"
            title="Tell us about your hospital"
            body="We use these details to set up your hospital profile. You can save a draft and come back at any time."
          />
          <Panel>
            <form
              className="grid gap-5 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                save(true);
              }}
            >
              <Field label="Registered hospital name" htmlFor="rn" error={req(d.registeredName)}>
                <Input
                  id="rn"
                  placeholder="As registered with CAC"
                  value={d.registeredName}
                  onChange={(e) => setD({ ...d, registeredName: e.target.value })}
                />
              </Field>
              <Field label="Trading name" htmlFor="tn">
                <Input
                  id="tn"
                  placeholder="The name patients know"
                  value={d.tradingName}
                  onChange={(e) => setD({ ...d, tradingName: e.target.value })}
                />
              </Field>
              <Field label="Hospital category" htmlFor="cat" error={req(d.category)}>
                <Select
                  id="cat"
                  value={d.category}
                  onChange={(e) => setD({ ...d, category: e.target.value })}
                >
                  <option value="">Select category</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="CAC registration number" htmlFor="cac" error={req(d.cacNumber)}>
                <Input
                  id="cac"
                  placeholder="RC 0000000"
                  value={d.cacNumber}
                  onChange={(e) => setD({ ...d, cacNumber: e.target.value })}
                />
              </Field>
              <Field
                label="Facility address"
                htmlFor="addr"
                error={req(d.address)}
                className="sm:col-span-2"
              >
                <Input
                  id="addr"
                  placeholder="Street, city, state"
                  value={d.address}
                  onChange={(e) => setD({ ...d, address: e.target.value })}
                />
              </Field>
              <Field label="Number of branches" htmlFor="br">
                <Input
                  id="br"
                  type="number"
                  min={1}
                  value={d.branches ?? 1}
                  onChange={(e) =>
                    setD({ ...d, branches: Math.max(1, Number(e.target.value) || 1) })
                  }
                />
              </Field>
              <Field
                label="Facility licence number"
                htmlFor="lic"
                error={req(d.licenceNumber ?? '')}
              >
                <Input
                  id="lic"
                  placeholder="As on your operating licence"
                  value={d.licenceNumber ?? ''}
                  onChange={(e) => setD({ ...d, licenceNumber: e.target.value })}
                />
              </Field>
              <h2 className="pt-2 text-lg font-semibold text-text-primary sm:col-span-2">
                Authorised representative
              </h2>
              <Field label="Full name" htmlFor="fn" error={req(r.fullName)}>
                <Input
                  id="fn"
                  autoComplete="name"
                  placeholder="Representative full name"
                  value={r.fullName}
                  onChange={(e) => setR({ ...r, fullName: e.target.value })}
                />
              </Field>
              <Field label="Role at the hospital" htmlFor="role" error={req(r.role)}>
                <Input
                  id="role"
                  placeholder="e.g. Medical director"
                  value={r.role}
                  onChange={(e) => setR({ ...r, role: e.target.value })}
                />
              </Field>
              <Field label="Work email" htmlFor="em" error={req(r.email) ?? email}>
                <Input
                  id="em"
                  type="email"
                  autoComplete="email"
                  placeholder="name@hospital.com"
                  value={r.email}
                  onChange={(e) => setR({ ...r, email: e.target.value })}
                />
              </Field>
              <Field
                label="Phone number"
                htmlFor="ph"
                hint="Used for OTP verification"
                error={req(r.phone) ?? phone}
              >
                <Input
                  id="ph"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+234 801 234 5678"
                  value={r.phone}
                  onChange={(e) => setR({ ...r, phone: e.target.value })}
                />
              </Field>
              {(actionError || saved) && (
                <div className="sm:col-span-2">
                  {actionError ? (
                    <Banner tone="danger">{actionError}</Banner>
                  ) : (
                    <Banner tone="success">
                      Draft saved. Come back on this browser to continue.
                    </Banner>
                  )}
                </div>
              )}
              {tried && !valid && (
                <div className="sm:col-span-2">
                  <Banner tone="warning">Fill in the highlighted fields to continue.</Banner>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 sm:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  loading={busy === 'draft'}
                  onClick={() => save(false)}
                >
                  Save draft
                </Button>
                <Button type="submit" loading={busy === 'next'}>
                  Continue to verification
                </Button>
              </div>
            </form>
          </Panel>
        </>
      )}
    </OnboardingShell>
  );
}
