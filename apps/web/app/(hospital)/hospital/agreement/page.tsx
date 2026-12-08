'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import type { HospitalAgreement } from '@trustlayer/types';
import { Badge, Banner, Button, Modal, PageHeader, Panel, Skeleton } from '@trustlayer/ui-web';
import { download } from '../../../../lib/download';
import { longDate } from '../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../lib/hospital/api';
import { hq, useCan } from '../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../lib/hospital/Shell';

const asText = (a: HospitalAgreement) =>
  [
    `TrustLayer Healthcare hospital agreement · version ${a.version}`,
    `Accepted ${longDate(a.acceptedAt)} by ${a.acceptedBy}`,
    '',
    ...a.clauses.flatMap((c) => [c.title.toUpperCase(), c.text, '']),
  ].join('\n');

/** HP16 Agreement */
function Agreement() {
  const a = useQuery({ queryKey: hq.agreement, queryFn: hospitalApi.agreement });
  const canAmend = useCan('profile');
  const [clause, setClause] = useState<HospitalAgreement['clauses'][number] | null>(null);
  const x = a.data;
  return (
    <>
      <PageHeader
        title="Hospital agreement"
        subtitle="Your active agreement with TrustLayer Healthcare."
        actions={
          <Button
            disabled={!x}
            onClick={() => x && download(`trustlayer-agreement-v${x.version}.txt`, asText(x))}
          >
            Download
          </Button>
        }
      />
      {a.isError && <Banner tone="danger">{errorMessage(a.error)}</Banner>}
      {!x ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
          <Panel
            title={`Agreement terms · version ${x.version}`}
            action={
              <Badge tone={x.status === 'active' ? 'success' : 'warning'}>
                {x.status === 'active' ? 'Active' : 'Pending'}
              </Badge>
            }
          >
            <ul className="flex flex-col divide-y divide-border-subtle">
              {x.clauses.map((c) => (
                <li key={c.title} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{c.title}</p>
                    <p className="text-xs text-text-muted">{c.summary}</p>
                  </div>
                  <Button variant="link" size="sm" onClick={() => setClause(c)}>
                    View clause
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Key terms">
            <dl className="flex flex-col gap-4 text-sm">
              {[
                ['Accepted', `${longDate(x.acceptedAt)} by ${x.acceptedBy}`],
                ['Settlement timing', x.settlementTiming],
                ['Service fee', x.serviceFee],
                ['Next review', longDate(x.nextReview)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-text-muted">
              Settlement amounts cannot be changed after approval without an authorised amendment.
            </p>
            {canAmend && (
              <Link
                href="/hospital/profile"
                className="mt-4 block border-t border-border-subtle pt-4 text-sm font-medium text-brand-accent hover:underline"
              >
                Request an amendment
              </Link>
            )}
          </Panel>
        </div>
      )}
      <Modal open={!!clause} title={clause?.title ?? ''} onClose={() => setClause(null)}>
        <p className="text-sm text-text-secondary">{clause?.text}</p>
      </Modal>
    </>
  );
}

export default function AgreementPage() {
  return (
    <HospitalShell area="agreement" title="Agreement" breadcrumb={['Administration', 'Agreement']}>
      <Agreement />
    </HospitalShell>
  );
}
