'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Badge,
  Banner,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
  Skeleton,
  Textarea,
} from '@trustlayer/ui-web';
import { longDate } from '../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../lib/hospital/api';
import { hq } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="text-sm font-medium text-text-primary">{value}</dd>
    </div>
  );
}

/** HP15 Hospital profile */
function Profile() {
  const p = useQuery({ queryKey: hq.profile, queryFn: hospitalApi.profile });
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const change = useMutation({
    mutationFn: () => hospitalApi.requestProfileChange(text.trim()),
    onSuccess: () => (setOpen(false), setText('')),
  });
  const x = p.data;
  return (
    <>
      <PageHeader
        title="Hospital profile"
        subtitle="Details submitted during onboarding. Changes go through TrustLayer review."
        actions={<Button onClick={() => (change.reset(), setOpen(true))}>Request change</Button>}
      />
      {change.isSuccess && <Banner tone="success">{change.data.message}</Banner>}
      {p.isError && <Banner tone="danger">{errorMessage(p.error)}</Banner>}
      {!x ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
          <Panel title="Facility details">
            <dl className="grid gap-5 sm:grid-cols-2">
              <Item label="Registered name" value={x.registeredName} />
              <Item label="Trading name" value={x.name} />
              <Item label="Hospital category" value={x.category} />
              <Item label="Registration number" value={x.registrationNumber} />
              <Item label="Facility address" value={x.address} />
              <Item label="Number of branches" value={String(x.branches.length)} />
            </dl>
            <hr className="my-5 border-border-subtle" />
            <h3 className="mb-4 text-base font-semibold">Contact and representative</h3>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Item label="Phone" value={x.phone} />
              <Item label="Email" value={x.email} />
              <Item label="Authorised representative" value={x.representative.name} />
              <Item label="Role" value={x.representative.role} />
            </dl>
          </Panel>
          <Panel
            title="Verification"
            action={
              x.verifiedAt ? (
                <Badge tone="success">Verified</Badge>
              ) : (
                <Badge tone="warning">In review</Badge>
              )
            }
          >
            <div className="flex flex-col gap-3">
              {x.verifiedAt && (
                <p className="text-sm text-text-secondary">{`Verified on ${longDate(x.verifiedAt)} by TrustLayer operations.`}</p>
              )}
              <ul className="flex flex-col gap-2">
                {x.documents.map((d) => (
                  <li key={d.name} className="flex items-center justify-between gap-3 text-sm">
                    <span>{d.name}</span>
                    <Badge tone={d.status === 'verified' ? 'success' : 'warning'}>
                      {d.status === 'verified' ? 'Verified' : 'Pending'}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-text-muted">
                To update documents, use Request change. Changes are reviewed before they apply.
              </p>
            </div>
          </Panel>
        </div>
      )}
      <Modal
        open={open}
        title="Request a profile change"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={text.trim().length < 10}
              loading={change.isPending}
              onClick={() => change.mutate()}
            >
              Send request
            </Button>
          </>
        }
      >
        {change.isError && <Banner tone="danger">{errorMessage(change.error)}</Banner>}
        <Field
          label="What needs to change?"
          htmlFor="change"
          hint="For example a new branch, a new representative or new bank details. Operations may ask for documents."
        >
          <Textarea id="change" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

export default function ProfilePage() {
  return (
    <HospitalShell
      area="profile"
      title="Hospital profile"
      breadcrumb={['Administration', 'Hospital profile']}
    >
      <Profile />
    </HospitalShell>
  );
}
