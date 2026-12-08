'use client';
import { Suspense, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { HospitalRequest } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  Dropzone,
  Field,
  Input,
  KeyRow,
  Modal,
  Panel,
  Skeleton,
  Stepper,
  Textarea,
} from '@trustlayer/ui-web';
import { longDate, naira } from '../../../../../lib/format';
import { errorMessage, hospitalApi, isForbidden } from '../../../../../lib/hospital/api';
import { hq, useCan, useRequest } from '../../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../../lib/hospital/Shell';
import { useMe } from '../../../../../lib/hospital/session';
import { needsPatient, requestStatus } from '../../../../../lib/hospital/status';

const nextStepTone = (r: HospitalRequest) =>
  r.status === 'declined' || r.status === 'disputed'
    ? 'danger'
    : r.status === 'settled'
      ? 'success'
      : ['cancelled', 'draft'].includes(r.status)
        ? 'neutral'
        : needsPatient.includes(r.status) || r.status === 'more_information'
          ? 'warning'
          : 'info';

function Documents({ names }: { names: string[] }) {
  if (!names.length) return <>None</>;
  return (
    <span className="flex flex-col items-end gap-1">
      {names.map((n) => (
        <span key={n} className="text-brand-accent">
          {n}
        </span>
      ))}
    </span>
  );
}

/** HP14 Medical staff view: treatment and billing only. */
function LimitedView({ r, branch }: { r: HospitalRequest; branch: string }) {
  return (
    <>
      <Banner tone="info" title="Limited view">
        Your role shows treatment and billing details only.
      </Banner>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{r.reference}</h1>
          <Badge tone={requestStatus[r.status].tone}>{requestStatus[r.status].label}</Badge>
        </div>
        <p className="mt-1 text-sm text-text-secondary">{r.patient.label}</p>
      </div>
      <Panel title="Treatment and billing">
        <dl>
          <KeyRow label="Treatment category">{r.treatmentCategory}</KeyRow>
          <KeyRow label="Total cost">{naira(r.totalCost)}</KeyRow>
          <KeyRow label="Branch">{branch}</KeyRow>
          <KeyRow label="Documents">
            <Documents names={r.documents} />
          </KeyRow>
        </dl>
      </Panel>
    </>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const created = useSearchParams().get('created');
  const { staff, hospital } = useMe();
  const canAct = useCan('createRequest');
  const canSettle = useCan('settlements');
  const qc = useQueryClient();
  const req = useRequest(id);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [infoNote, setInfoNote] = useState('');
  const [infoDocs, setInfoDocs] = useState<string[]>([]);
  const refresh = (r?: HospitalRequest) => {
    if (r) qc.setQueryData(hq.request(id), r);
    qc.invalidateQueries({ queryKey: hq.requests });
    qc.invalidateQueries({ queryKey: hq.dashboard });
  };
  const resend = useMutation({ mutationFn: () => hospitalApi.resendLink(id) });
  const cancel = useMutation({
    mutationFn: () => hospitalApi.cancelRequest(id, reason.trim() || undefined),
    onSuccess: (r) => (refresh(r), setCancelOpen(false)),
  });
  const submit = useMutation({ mutationFn: () => hospitalApi.submitDraft(id), onSuccess: refresh });
  const info = useMutation({
    mutationFn: () =>
      hospitalApi.sendInfo(id, { note: infoNote.trim() || undefined, documents: infoDocs }),
    onSuccess: (r) => (refresh(r), setInfoDocs([]), setInfoNote('')),
  });

  if (req.isPending)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  if (!req.data)
    return (
      <Banner
        tone="danger"
        title={isForbidden(req.error) ? 'You cannot open this request' : 'Request not found'}
      >
        {isForbidden(req.error)
          ? 'It belongs to a branch your role cannot see.'
          : errorMessage(req.error)}
      </Banner>
    );
  const r = req.data;
  const branch = hospital.branches.find((b) => b.id === r.branchId)?.name ?? '—';
  if (staff.role === 'medical_staff') return <LimitedView r={r} branch={branch} />;
  const cancellable =
    canAct &&
    ![
      'settled',
      'settlement_processing',
      'ready_for_settlement',
      'cancelled',
      'declined',
      'disputed',
    ].includes(r.status);

  return (
    <>
      {created === '1' && (
        <Banner
          tone="success"
          title="Request submitted"
        >{`We sent ${r.patient.label} a secure link to give consent (${r.patient.maskedPhone}).`}</Banner>
      )}
      {created === 'draft' && (
        <Banner tone="info" title="Draft saved">
          Submit it when the billing details and invoice are ready.
        </Banner>
      )}
      {resend.isSuccess && <Banner tone="success">{resend.data.message}</Banner>}
      {(resend.isError || submit.isError) && (
        <Banner tone="danger">{errorMessage(resend.error ?? submit.error)}</Banner>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{r.reference}</h1>
            <Badge tone={requestStatus[r.status].tone}>{requestStatus[r.status].label}</Badge>
          </div>
          <p className="mt-1 text-sm text-text-secondary">{`${r.patient.label} · ${r.treatmentCategory} · ${branch} · created by ${r.createdBy}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAct && needsPatient.includes(r.status) && (
            <Button variant="outline" loading={resend.isPending} onClick={() => resend.mutate()}>
              Resend link
            </Button>
          )}
          {canAct && r.status === 'draft' && (
            <Button loading={submit.isPending} onClick={() => submit.mutate()}>
              Submit request
            </Button>
          )}
          {r.status === 'disputed' && canSettle && (
            <ButtonLink variant="outline" href="/hospital/settlements">
              View settlement
            </ButtonLink>
          )}
          {cancellable && (
            <Button variant="danger" onClick={() => setCancelOpen(true)}>
              Cancel request
            </Button>
          )}
        </div>
      </div>
      {r.status !== 'draft' && (
        <Panel title="Progress">
          <div className="pt-2">
            <Stepper steps={r.steps} />
          </div>
        </Panel>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <Panel title="Billing">
            <dl>
              <KeyRow label="Total cost">{naira(r.totalCost)}</KeyRow>
              <KeyRow label="Treatment category">{r.treatmentCategory}</KeyRow>
              <KeyRow label="Branch">{branch}</KeyRow>
              <KeyRow label="Bill reference">{r.billReference ?? '—'}</KeyRow>
              {r.note && <KeyRow label="Treatment note">{r.note}</KeyRow>}
              <KeyRow label="Created">{`${longDate(r.createdAt)} by ${r.createdBy}`}</KeyRow>
              <KeyRow label="Documents">
                <Documents names={r.documents} />
              </KeyRow>
            </dl>
          </Panel>
          {r.status === 'more_information' && canAct && (
            <Panel title="Send the information requested">
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  info.mutate();
                }}
              >
                {info.isError && <Banner tone="danger">{errorMessage(info.error)}</Banner>}
                <Dropzone
                  label="Upload updated invoice"
                  hint="PDF, JPG or PNG up to 10 MB"
                  files={infoDocs}
                  onFiles={setInfoDocs}
                />
                <Field
                  label="Note for the reviewer (optional)"
                  htmlFor="info-note"
                  hint="Billing details only. No clinical information."
                >
                  <Input
                    id="info-note"
                    value={infoNote}
                    onChange={(e) => setInfoNote(e.target.value)}
                  />
                </Field>
                <Button
                  type="submit"
                  disabled={!infoDocs.length}
                  loading={info.isPending}
                  className="self-start"
                >
                  Send to reviewer
                </Button>
              </form>
            </Panel>
          )}
        </div>
        <div className="flex flex-col gap-4">
          {r.statusNote && (
            <Banner
              tone={nextStepTone(r)}
              title={
                r.status === 'more_information'
                  ? 'Additional information required'
                  : r.status === 'settled'
                    ? 'Complete'
                    : 'Next step'
              }
            >
              {r.statusNote}
            </Banner>
          )}
          <Panel title="Privacy">
            <p className="text-sm text-text-secondary">
              Hospitals see status only. Financial assessment details are never shown.
            </p>
          </Panel>
        </div>
      </div>
      <Modal
        open={cancelOpen}
        title={`Cancel ${r.reference}?`}
        onClose={() => setCancelOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Keep request
            </Button>
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel request
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          The patient is told the request was cancelled and their link stops working. You can&apos;t
          undo this.
        </p>
        {cancel.isError && <Banner tone="danger">{errorMessage(cancel.error)}</Banner>}
        <Field label="Reason (optional)" htmlFor="reason" hint="Shown in the request history">
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-20"
          />
        </Field>
      </Modal>
    </>
  );
}

/** HP9 Request detail · HP9-info · HP9-cancelled · HP9-disputed · HP14 medical view */
export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const req = useRequest(id);
  return (
    <HospitalShell
      area="requests"
      title="Financing requests"
      breadcrumb={['Financing requests', req.data?.reference ?? '…']}
    >
      <Suspense>
        <Detail />
      </Suspense>
    </HospitalShell>
  );
}
