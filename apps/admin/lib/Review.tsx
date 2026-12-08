'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminHospital, AdminInstitution, ReviewDocument } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  Checkbox,
  DataTable,
  Field,
  Input,
  KeyRow,
  Modal,
  PageHeader,
  Panel,
  Skeleton,
  Tabs,
} from '@trustlayer/ui-web';
import { adminApi, errorMessage } from './api';
import { longDate } from './format';
import { aq } from './hooks';
import { docStatus, reviewStatus } from './status';

type Kind = 'hospitals' | 'institutions';
type Org = AdminHospital | AdminInstitution;
const api = (k: Kind) =>
  adminApi[k] as unknown as {
    list: () => Promise<Org[]>;
    get: (id: string) => Promise<Org>;
    setDocument: (id: string, name: string, s: ReviewDocument['status']) => Promise<Org>;
    decide: (
      id: string,
      b: {
        decision: 'approve' | 'reject' | 'request_documents' | 'suspend';
        reason?: string;
        documents?: string[];
      },
    ) => Promise<Org>;
  };
const keys = (k: Kind) =>
  k === 'hospitals'
    ? { list: aq.hospitals, one: aq.hospital }
    : { list: aq.institutions, one: aq.institution };

/** AD3 Hospitals · AD5 Institutions */
export function ReviewList({ kind }: { kind: Kind }) {
  const router = useRouter();
  const list = useQuery({ queryKey: keys(kind).list, queryFn: api(kind).list });
  const [tab, setTab] = useState<'review' | 'all'>('review');
  const rows = (list.data ?? []).filter(
    (x) => tab === 'all' || ['pending_review', 'documents_requested'].includes(x.status),
  );
  return (
    <>
      <PageHeader
        title={kind === 'hospitals' ? 'Hospitals' : 'Institutions'}
        subtitle={
          kind === 'hospitals'
            ? 'Review hospital onboarding and manage partner hospitals.'
            : 'Review lenders and manage institutional access.'
        }
      />
      {list.isError && <Banner tone="danger">{errorMessage(list.error)}</Banner>}
      <Panel
        flush
        title={
          <Tabs
            label="Filter"
            value={tab}
            onChange={setTab}
            tabs={[
              {
                value: 'review',
                label: 'Needs review',
                count: (list.data ?? []).filter((x) =>
                  ['pending_review', 'documents_requested'].includes(x.status),
                ).length,
              },
              { value: 'all', label: 'All', count: list.data?.length },
            ]}
          />
        }
      >
        {list.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (
          <DataTable<Org>
            caption={kind}
            rows={rows}
            rowKey={(x) => x.id}
            onRowClick={(x) => router.push(`/${kind}/${x.id}`)}
            empty="Nothing waiting for review."
            columns={[
              {
                key: 'name',
                label: 'Name',
                render: (x) => <span className="font-medium text-text-primary">{x.name}</span>,
              },
              {
                key: 'detail',
                label: kind === 'hospitals' ? 'City' : 'Licence',
                render: (x) =>
                  'city' in x
                    ? `${x.city} · ${x.branches} ${x.branches === 1 ? 'branch' : 'branches'}`
                    : x.licence,
              },
              {
                key: 'docs',
                label: 'Documents',
                render: (x) =>
                  `${x.documents.filter((d) => d.status === 'verified').length} of ${x.documents.length} verified`,
              },
              { key: 'sub', label: 'Submitted', render: (x) => longDate(x.submittedAt) },
              {
                key: 'status',
                label: 'Status',
                render: (x) => (
                  <Badge tone={reviewStatus[x.status].tone}>{reviewStatus[x.status].label}</Badge>
                ),
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

/** AD4 Hospital review · AD5-a Institution review */
export function ReviewDetail({ kind, id }: { kind: Kind; id: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: keys(kind).one(id), queryFn: () => api(kind).get(id) });
  const [reason, setReason] = useState('');
  const [docOpen, setDocOpen] = useState<ReviewDocument | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requested, setRequested] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const done = (x: Org) => {
    qc.setQueryData(keys(kind).one(id), x);
    qc.invalidateQueries({ queryKey: keys(kind).list });
    qc.invalidateQueries({ queryKey: aq.overview });
  };
  const setDoc = useMutation({
    mutationFn: (s: ReviewDocument['status']) => api(kind).setDocument(id, docOpen!.name, s),
    onSuccess: (x) => (done(x), setDocOpen(null)),
  });
  const decide = useMutation({
    mutationFn: (b: Parameters<ReturnType<typeof api>['decide']>[1]) => api(kind).decide(id, b),
    onSuccess: (x) => (done(x), setRequestOpen(false), setReason(''), setTried(false)),
  });
  if (!q.data)
    return q.isError ? (
      <Banner tone="danger">{errorMessage(q.error)}</Banner>
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  const x = q.data;
  const verified = x.documents.filter((d) => d.status === 'verified').length;
  const open = ['pending_review', 'documents_requested'].includes(x.status);
  const subtitle =
    'city' in x
      ? `Submitted ${longDate(x.submittedAt)} · ${x.branches} branches · Agreement ${x.agreementSigned ? 'signed' : 'not signed'}`
      : `Submitted ${longDate(x.submittedAt)} · ${x.licence} · ${x.plan}`;
  return (
    <>
      <PageHeader
        title={x.name}
        badge={<Badge tone={reviewStatus[x.status].tone}>{reviewStatus[x.status].label}</Badge>}
        subtitle={subtitle}
        actions={
          open ? (
            <>
              <Button
                variant="outline"
                onClick={() => (
                  setRequested(
                    x.documents.filter((d) => d.status !== 'verified').map((d) => d.name),
                  ),
                  decide.reset(),
                  setRequestOpen(true)
                )}
              >
                Request documents
              </Button>
              <Button
                variant="danger"
                loading={decide.isPending && decide.variables?.decision === 'reject'}
                onClick={() => (
                  setTried(true),
                  reason.trim().length >= 5 &&
                    decide.mutate({ decision: 'reject', reason: reason.trim() })
                )}
              >
                Reject
              </Button>
              <Button
                loading={decide.isPending && decide.variables?.decision === 'approve'}
                onClick={() => decide.mutate({ decision: 'approve' })}
              >
                Approve
              </Button>
            </>
          ) : x.status === 'active' ? (
            <Button
              variant="danger"
              onClick={() => (
                setTried(true),
                reason.trim().length >= 5 &&
                  decide.mutate({ decision: 'suspend', reason: reason.trim() })
              )}
            >
              Suspend
            </Button>
          ) : undefined
        }
      />
      {decide.isError && !requestOpen && (
        <Banner tone="danger">{errorMessage(decide.error)}</Banner>
      )}
      {decide.isSuccess && (
        <Banner tone="success">{`Decision recorded: ${reviewStatus[x.status].label.toLowerCase()}. ${x.status === 'active' ? 'They can now sign in and start using TrustLayer.' : ''}`}</Banner>
      )}
      {x.decisionNote && (
        <Banner tone="info" title="Last decision note">
          {x.decisionNote}
        </Banner>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title="Documents" flush>
          <DataTable
            caption="Documents"
            rows={x.documents}
            rowKey={(d) => d.name}
            columns={[
              {
                key: 'n',
                label: 'Document',
                render: (d) => <span className="text-text-primary">{d.name}</span>,
              },
              { key: 'f', label: 'File', render: (d) => (d.status === 'requested' ? '—' : d.file) },
              {
                key: 's',
                label: 'Status',
                render: (d) => (
                  <Badge tone={docStatus[d.status].tone}>{docStatus[d.status].label}</Badge>
                ),
              },
              {
                key: 'a',
                label: 'Action',
                render: (d) =>
                  d.status === 'requested' ? (
                    <span className="text-text-muted">Waiting</span>
                  ) : (
                    <button
                      type="button"
                      className="font-medium text-brand-accent hover:underline"
                      onClick={() => (setDoc.reset(), setDocOpen(d))}
                    >
                      Review
                    </button>
                  ),
              },
            ]}
          />
        </Panel>
        <Panel title="Decision">
          <div className="flex flex-col gap-1">
            <dl>
              <KeyRow label="Documents verified">{`${verified} of ${x.documents.length}`}</KeyRow>
              {'branches' in x ? (
                <KeyRow label="Branches">{x.branches}</KeyRow>
              ) : (
                <KeyRow label="Plan">{x.plan}</KeyRow>
              )}
              {'agreementSigned' in x ? (
                <KeyRow label="Agreement">{x.agreementSigned ? 'Signed' : 'Not signed'}</KeyRow>
              ) : (
                <KeyRow label="Assessments this month">{x.assessmentsThisMonth}</KeyRow>
              )}
            </dl>
            {(open || x.status === 'active') && (
              <Field
                label={`Reason (required if ${open ? 'rejecting' : 'suspending'})`}
                htmlFor="reason"
                error={tried && reason.trim().length < 5 ? 'Write a short reason.' : null}
              >
                <Input
                  id="reason"
                  placeholder="Write a short reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
            )}
            {open && verified < x.documents.length && (
              <p className="pt-2 text-xs text-status-warning">
                Verify every document before approving.
              </p>
            )}
            <p className="pt-3 text-xs text-text-muted">
              Your decision is recorded in the audit log.
            </p>
          </div>
        </Panel>
      </div>
      <Modal
        open={!!docOpen}
        title={docOpen?.name ?? ''}
        onClose={() => setDocOpen(null)}
        footer={
          <>
            <Button
              variant="outline"
              loading={setDoc.isPending && setDoc.variables === 'needs_check'}
              onClick={() => setDoc.mutate('needs_check')}
            >
              Needs check
            </Button>
            <Button
              variant="danger"
              loading={setDoc.isPending && setDoc.variables === 'rejected'}
              onClick={() => setDoc.mutate('rejected')}
            >
              Reject document
            </Button>
            <Button
              loading={setDoc.isPending && setDoc.variables === 'verified'}
              onClick={() => setDoc.mutate('verified')}
            >
              Mark verified
            </Button>
          </>
        }
        wide
      >
        <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border-default bg-background-secondary text-sm text-text-muted">{`${docOpen?.file} · preview opens here once the document service is connected`}</div>
        <p className="text-sm text-text-secondary">
          Check the name, registration number and expiry date match the application.
        </p>
        {setDoc.isError && <Banner tone="danger">{errorMessage(setDoc.error)}</Banner>}
      </Modal>
      <Modal
        open={requestOpen}
        title="Request documents"
        onClose={() => setRequestOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRequestOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!requested.length}
              loading={decide.isPending}
              onClick={() =>
                decide.mutate({
                  decision: 'request_documents',
                  documents: requested,
                  reason: reason.trim() || undefined,
                })
              }
            >
              Send request
            </Button>
          </>
        }
      >
        {decide.isError && <Banner tone="danger">{errorMessage(decide.error)}</Banner>}
        <p className="text-sm text-text-secondary">
          They get an email listing what to upload again.
        </p>
        {x.documents.map((d) => (
          <Checkbox
            key={d.name}
            label={d.name}
            checked={requested.includes(d.name)}
            onChange={(e) =>
              setRequested((r) =>
                e.target.checked ? [...r, d.name] : r.filter((n) => n !== d.name),
              )
            }
          />
        ))}
        <Field label="Message (optional)" htmlFor="msg">
          <Input
            id="msg"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. The facility licence has expired"
          />
        </Field>
      </Modal>
    </>
  );
}
