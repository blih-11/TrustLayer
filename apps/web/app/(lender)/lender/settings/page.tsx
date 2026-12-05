'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
  Skeleton,
} from '@trustlayer/ui-web';
import { longDate } from '../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../lib/lender/api';
import { lq } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';

/** LD13 Institution profile */
function Settings() {
  const qc = useQueryClient();
  const inst = useQuery({ queryKey: lq.institution, queryFn: lenderApi.institution });
  const [form, setForm] = useState<{
    contactEmail: string;
    contactPhone: string;
    dataProtectionOfficer: string;
  } | null>(null);
  const save = useMutation({
    mutationFn: () => lenderApi.updateInstitution(form!),
    onSuccess: (x) => (qc.setQueryData(lq.institution, x), setForm(null)),
  });
  const x = inst.data;
  if (!x)
    return inst.isError ? (
      <Banner tone="danger">{errorMessage(inst.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const v = form ?? {
    contactEmail: x.contactEmail,
    contactPhone: x.contactPhone,
    dataProtectionOfficer: x.dataProtectionOfficer,
  };
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...v, [k]: e.target.value });
  return (
    <>
      <PageHeader
        title="Institution profile"
        subtitle="Legal details were verified during onboarding. Contact TrustLayer to change them."
      />
      {save.isSuccess && <Banner tone="success">Contact details saved.</Banner>}
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Contacts">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Operations email" htmlFor="ce">
                <Input id="ce" type="email" value={v.contactEmail} onChange={set('contactEmail')} />
              </Field>
              <Field label="Operations phone" htmlFor="cp">
                <Input id="cp" type="tel" value={v.contactPhone} onChange={set('contactPhone')} />
              </Field>
              <Field
                label="Data protection officer"
                htmlFor="dpo"
                hint="Receives borrower data requests and breach notices"
              >
                <Input
                  id="dpo"
                  value={v.dataProtectionOfficer}
                  onChange={set('dataProtectionOfficer')}
                />
              </Field>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={!form} loading={save.isPending}>
                Save changes
              </Button>
              {form && (
                <Button variant="ghost" onClick={() => setForm(null)}>
                  Discard
                </Button>
              )}
            </div>
          </form>
        </Panel>
        <Panel
          title="Legal details"
          action={
            x.verifiedAt ? (
              <Badge tone="success">Verified</Badge>
            ) : (
              <Badge tone="warning">In review</Badge>
            )
          }
        >
          <dl className="flex flex-col gap-3 text-sm">
            {[
              ['Registered name', x.registeredName],
              ['Licence', x.licence],
              ['Registration number', x.registrationNumber],
              ['Address', x.address],
              ['Verified', x.verifiedAt ? longDate(x.verifiedAt) : 'Not yet'],
            ].map(([k, val]) => (
              <div key={k}>
                <dt className="text-xs text-text-muted">{k}</dt>
                <dd className="font-medium">{val}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <LenderShell area="settings" title="Settings" breadcrumb={['Account', 'Settings']}>
      <Settings />
    </LenderShell>
  );
}
