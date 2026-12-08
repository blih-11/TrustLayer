'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';
import {
  Badge,
  DataTable,
  EmptyState,
  Input,
  PageHeader,
  Panel,
  Skeleton,
} from '@trustlayer/ui-web';
import { longDate } from '../../../../lib/format';
import { useAssessments } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';

/** Assessment reports: every completed assessment with a report to review. */
function Reports() {
  const router = useRouter();
  const assessments = useAssessments();
  const [q, setQ] = useState('');
  const done = (assessments.data ?? []).filter(
    (a) =>
      a.status === 'completed' &&
      (!q || `${a.reference} ${a.borrower.ref}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <PageHeader
        title="Assessment reports"
        subtitle="Reports for completed assessments. Each view is logged for the borrower’s record."
      />
      <Panel
        flush
        title={
          <Input
            aria-label="Search reports"
            placeholder="Search reference or borrower"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-72"
          />
        }
      >
        {assessments.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : (assessments.data ?? []).every((a) => a.status !== 'completed') ? (
          <EmptyState
            Icon={FileText}
            title="No reports yet"
            body="Reports appear here once a borrower gives consent and the assessment completes."
          />
        ) : (
          <DataTable
            caption="Assessment reports"
            rows={done}
            rowKey={(a) => a.id}
            onRowClick={(a) => router.push(`/lender/reports/${a.id}`)}
            empty="No reports match."
            columns={[
              {
                key: 'ref',
                label: 'Assessment ref',
                render: (a) => <span className="font-medium text-text-primary">{a.reference}</span>,
              },
              { key: 'borrower', label: 'Borrower ref', render: (a) => a.borrower.ref },
              { key: 'purpose', label: 'Purpose', render: (a) => a.purpose },
              { key: 'date', label: 'Report date', render: (a) => longDate(a.updatedAt) },
              {
                key: 'consent',
                label: 'Consent',
                render: (a) =>
                  a.consent?.revokedAt ? (
                    <Badge tone="neutral">Data use stopped</Badge>
                  ) : (
                    <Badge tone="success">Active</Badge>
                  ),
              },
              { key: 'by', label: 'Requested by', render: (a) => a.requestedBy.name },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export default function ReportsPage() {
  return (
    <LenderShell area="reports" title="Assessment reports" breadcrumb={['Assessment reports']}>
      <Reports />
    </LenderShell>
  );
}
