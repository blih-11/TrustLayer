'use client';
import { ReviewList } from '../../lib/Review';
import { AdminShell } from '../../lib/Shell';

export default function InstitutionsPage() {
  return (
    <AdminShell area="institutions" title="Institutions" breadcrumb={['Institutions']}>
      <ReviewList kind="institutions" />
    </AdminShell>
  );
}
