'use client';
import { useParams } from 'next/navigation';
import { ReviewDetail } from '../../../lib/Review';
import { AdminShell } from '../../../lib/Shell';

export default function HospitalReviewPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminShell area="hospitals" title="Hospitals" breadcrumb={['Hospitals', 'Review']}>
      <ReviewDetail kind="hospitals" id={id} />
    </AdminShell>
  );
}
