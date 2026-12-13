'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { OrgDetails } from '@trustlayer/types';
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

const TYPES = ['Commercial bank', 'Microfinance bank', 'Fintech', 'Digital lender', 'Cooperative'];
const REGULATORS = ['CBN', 'FCCPC', 'SEC', 'NAICOM', 'Other'];
const empty: OrgDetails = {
  registeredName: '',
  tradingName: '',
  category: '',
  cacNumber: '',
  address: '',
  regulator: '',
  licenceNumber: '',
  website: '',
  businessEmail: '',
};

/** IO1 Institution details */
export default function InstitutionDetailsPage() {
  const router = useRouter();
  const { app, error } = useOnboarding('institution');
  useStatusRedirect(app, ['draft']);
  const { busy, error: actionError, run } = useAction();
  const [d, setD] = useState<OrgDetails>(empty);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (app && loaded !== app.id) {
    setLoaded(app.id);
    if (app.details) setD({ ...empty, ...app.details });
  }

  const set = (k: keyof OrgDetails) => (e: { target: { value: string } }) =>
    setD({ ...d, [k]: e.target.value });
  const req = (v?: string) => (tried && !v?.trim() ? 'Required' : null);
  const emailBad = !!d.businessEmail && !/^\S+@\S+\.\S+$/.test(d.businessEmail);
  const valid =
    [
      d.registeredName,
      d.category,
      d.cacNumber,
      d.address,
      d.regulator,
      d.licenceNumber,
      d.businessEmail,
    ].every((v) => v?.trim()) && !emailBad;

  const save = async (next: boolean) => {
    if (!app) return;
    if (next) {
      setTried(true);
      if (!valid) return;
    }
    const a = await run(next ? 'next' : 'draft', () =>
      onboardingApi.update(app.id, { details: d }),
    );
    if (!a) return;
    if (next) router.push('/register/institution/documents');
    else setSaved(true);
  };

  return (
    <OnboardingShell
      kind="institution"
      states={['current']}
      art="institution"
      caption="Built for banks, MFBs, fintechs and digital lenders."
    >
      {!app ? (
        <Loading error={error} />
      ) : (
        <>
          <StepHeading
            eyebrow="Step 1 of 5"
            title="Register your institution"
            body="Tell us who you are. We use this to create your institutional profile and verify your business."
          />
          <Panel>
            <form
              className="grid gap-5 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                save(true);
              }}
            >
              <Field label="Registered institution name" htmlFor="rn" error={req(d.registeredName)}>
                <Input
                  id="rn"
                  placeholder="As registered with CAC"
                  value={d.registeredName}
                  onChange={set('registeredName')}
                />
              </Field>
              <Field label="Trading name" htmlFor="tn">
                <Input
                  id="tn"
                  placeholder="The name customers know"
                  value={d.tradingName}
                  onChange={set('tradingName')}
                />
              </Field>
              <Field label="Institution type" htmlFor="ty" error={req(d.category)}>
                <Select id="ty" value={d.category} onChange={set('category')}>
                  <option value="">Select institution type</option>
                  {TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="CAC registration number" htmlFor="cac" error={req(d.cacNumber)}>
                <Input
                  id="cac"
                  placeholder="RC 0000000"
                  value={d.cacNumber}
                  onChange={set('cacNumber')}
                />
              </Field>
              <Field label="Regulator" htmlFor="reg" error={req(d.regulator)}>
                <Select id="reg" value={d.regulator} onChange={set('regulator')}>
                  <option value="">Select regulator</option>
                  {REGULATORS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Licence or approval number" htmlFor="lic" error={req(d.licenceNumber)}>
                <Input
                  id="lic"
                  placeholder="As issued by your regulator"
                  value={d.licenceNumber}
                  onChange={set('licenceNumber')}
                />
              </Field>
              <Field
                label="Head office address"
                htmlFor="addr"
                error={req(d.address)}
                className="sm:col-span-2"
              >
                <Input
                  id="addr"
                  placeholder="Street, city, state"
                  value={d.address}
                  onChange={set('address')}
                />
              </Field>
              <Field label="Website" htmlFor="web">
                <Input
                  id="web"
                  type="url"
                  placeholder="www.institution.com"
                  value={d.website}
                  onChange={set('website')}
                />
              </Field>
              <Field
                label="Business email"
                htmlFor="em"
                error={req(d.businessEmail) ?? (tried && emailBad ? 'Enter a valid email' : null)}
              >
                <Input
                  id="em"
                  type="email"
                  placeholder="name@institution.com"
                  value={d.businessEmail}
                  onChange={set('businessEmail')}
                />
              </Field>
              {(actionError || saved || (tried && !valid)) && (
                <div className="sm:col-span-2">
                  {actionError ? (
                    <Banner tone="danger">{actionError}</Banner>
                  ) : tried && !valid ? (
                    <Banner tone="warning">Fill in the highlighted fields to continue.</Banner>
                  ) : (
                    <Banner tone="success">
                      Draft saved. Come back on this browser to continue.
                    </Banner>
                  )}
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
