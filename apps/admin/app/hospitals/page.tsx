'use client';
import { ReviewList } from '../../lib/Review';
import { AdminShell } from '../../lib/Shell';

export default function HospitalsPage() {
  return (
    <AdminShell area="hospitals" title="Hospitals" breadcrumb={['Hospitals']}>
      <ReviewList kind="hospitals" />
    </AdminShell>
  );
}
