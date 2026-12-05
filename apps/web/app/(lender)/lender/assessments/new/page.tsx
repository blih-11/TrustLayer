'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Banner,
  Button,
  ButtonLink,
  Field,
  Input,
  NumberedSteps,
  PageHeader,
  Panel,
  Select,
  cn,
} from '@trustlayer/ui-web';
import { errorMessage, lenderApi } from '../../../../../lib/lender/api';
import { lq } from '../../../../../lib/lender/hooks';
import { LenderShell } from '../../../../../lib/lender/Shell';
import { purposes } from '../../../../../lib/lender/status';

const channels = [
  ['sms', 'SMS'],
  ['email', 'Email'],
  ['both', 'SMS and email'],
] as const;

/** LD5 New borrower assessment */
function NewAssessment() {
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [ref, setRef] = useState('');
  const [purpose, setPurpose] = useState('');
  const [repayment, setRepayment] = useState('');
  const [channel, setChannel] = useState<'sms' | 'email' | 'both'>('sms');
  const [tried, setTried] = useState(false);
  const digits = phone.replace(/\D/g, '');
  const errors = {
    name: name.trim().length < 3 ? 'Enter the borrower’s full name as on their ID.' : null,
    phone: digits.length < 10 ? 'Enter a valid phone number.' : null,
    email:
      channel !== 'sms' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
        ? 'Enter an email to send the consent link by email.'
        : email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
          ? 'Check the email address.'
          : null,
    purpose: !purpose ? 'Choose the purpose. The borrower sees it in the consent request.' : null,
  };
  const valid = !Object.values(errors).some(Boolean);
  const create = useMutation({
    mutationFn: () =>
      lenderApi.createAssessment({
        borrowerName: name.trim(),
        phone: digits,
        email: email.trim() || undefined,
        borrowerRef: ref.trim() || undefined,
        purpose,
        type: 'Credit and affordability',
        channel,
        proposedRepayment: Number(repayment.replace(/\D/g, '')) || undefined,
      }),
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: lq.assessments });
      qc.invalidateQueries({ queryKey: lq.dashboard });
      router.push(`/lender/assessments/${a.id}?sent=1`);
    },
  });
  const err = (k: keyof typeof errors) => (tried ? errors[k] : null);
  return (
    <>
      <PageHeader
        title="New borrower assessment"
        subtitle="Request consent first. No financial data is accessed until the borrower approves."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Panel>
          <form
            className="flex flex-col gap-6 pt-5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setTried(true);
              if (valid) create.mutate();
            }}
          >
            {create.isError && <Banner tone="danger">{errorMessage(create.error)}</Banner>}
            <section className="flex flex-col gap-4">
              <h2 className="text-base font-semibold">Borrower details</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Borrower full name"
                  htmlFor="name"
                  hint="As shown on their ID"
                  error={err('name')}
                >
                  <Input
                    id="name"
                    placeholder="Enter full name"
                    value={name}
                    invalid={!!err('name')}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
                <Field
                  label="Phone number"
                  htmlFor="phone"
                  hint="Consent link is sent here"
                  error={err('phone')}
                >
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+234 801 234 5678"
                    value={phone}
                    invalid={!!err('phone')}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <Field
                  label={channel === 'sms' ? 'Email (optional)' : 'Email'}
                  htmlFor="email"
                  hint="Used if SMS cannot be delivered"
                  error={err('email')}
                >
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    invalid={!!err('email')}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field
                  label="Borrower reference (optional)"
                  htmlFor="ref"
                  hint="Your internal reference"
                >
                  <Input
                    id="ref"
                    placeholder="e.g. BR-001"
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                  />
                </Field>
              </div>
            </section>
            <hr className="border-border-subtle" />
            <section className="flex flex-col gap-4">
              <h2 className="text-base font-semibold">Assessment details</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Purpose of assessment"
                  htmlFor="purpose"
                  hint="Shown to the borrower in the consent request"
                  error={err('purpose')}
                >
                  <Select
                    id="purpose"
                    value={purpose}
                    invalid={!!err('purpose')}
                    onChange={(e) => setPurpose(e.target.value)}
                  >
                    <option value="">Select purpose</option>
                    {purposes.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Assessment type" htmlFor="type" hint="Included in your plan">
                  <Select id="type" defaultValue="Credit and affordability">
                    <option>Credit and affordability</option>
                  </Select>
                </Field>
                <Field
                  label="Proposed monthly repayment (₦, optional)"
                  htmlFor="repay"
                  hint="Used to describe affordability headroom"
                >
                  <Input
                    id="repay"
                    inputMode="numeric"
                    placeholder="e.g. 150,000"
                    value={repayment}
                    onChange={(e) => setRepayment(e.target.value)}
                  />
                </Field>
              </div>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">Send consent request by</legend>
                <div className="flex flex-wrap gap-2">
                  {channels.map(([v, l]) => (
                    <label
                      key={v}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm',
                        channel === v
                          ? 'border-brand-accent bg-brand-accent-subtle text-brand-accent'
                          : 'border-border-default',
                      )}
                    >
                      <input
                        type="radio"
                        name="channel"
                        value={v}
                        checked={channel === v}
                        onChange={() => setChannel(v)}
                        className="accent-(--tl-color-brand-accent)"
                      />
                      {l}
                    </label>
                  ))}
                </div>
              </fieldset>
            </section>
            <div className="flex justify-end gap-2">
              <ButtonLink variant="outline" href="/lender/assessments">
                Cancel
              </ButtonLink>
              <Button type="submit" loading={create.isPending}>
                Send consent request
              </Button>
            </div>
          </form>
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="What happens next">
            <NumberedSteps
              items={[
                {
                  title: 'Consent request sent',
                  body: 'The borrower gets a secure link by SMS or email.',
                },
                {
                  title: 'Borrower reviews and approves',
                  body: 'They choose what to share and can decline at any time.',
                },
                { title: 'Assessment runs', body: 'Only consented, validated data is used.' },
                {
                  title: 'Report ready',
                  body: 'You review the report and make your own lending decision.',
                },
              ]}
            />
          </Panel>
          <Banner tone="info" title="Lender decision stays with you">
            TrustLayer provides evidence and an explanation. It does not approve or reject credit.
          </Banner>
        </div>
      </div>
    </>
  );
}

export default function NewAssessmentPage() {
  return (
    <LenderShell
      area="assessments"
      title="Borrower assessment"
      breadcrumb={['Borrower assessment', 'New']}
    >
      <NewAssessment />
    </LenderShell>
  );
}
