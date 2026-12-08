'use client';
import { useParams } from 'next/navigation';
import { ReviewDetail } from '../../../lib/Review';
import { AdminShell } from '../../../lib/Shell';

export default function InstitutionReviewPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminShell area="institutions" title="Institutions" breadcrumb={['Institutions', 'Review']}>
      <ReviewDetail kind="institutions" id={id} />
    </AdminShell>
  );
}
