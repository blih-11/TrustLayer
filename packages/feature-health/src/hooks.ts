import { api, useQuery } from '@trustlayer/mobile-core';
import type { Application } from '@trustlayer/types';

export const hk = {
  apps: ['health', 'applications'] as const,
  app: (id: string) => ['health', 'application', id] as const,
  payments: ['health', 'payments'] as const,
  payment: (id: string) => ['health', 'payment', id] as const,
  methods: ['health', 'methods'] as const,
  support: ['health', 'support'] as const,
  notices: ['health', 'notices'] as const,
};

const moving = (a?: Application) =>
  !!a &&
  ['awaiting_assessment', 'under_review', 'ready_for_settlement', 'settlement_processing'].includes(
    a.status,
  );

export const useApplications = () =>
  useQuery({
    queryKey: hk.apps,
    queryFn: api.health.applications,
    refetchInterval: (q) => (q.state.data?.some((a) => moving(a)) ? 2000 : false),
  });

export const useApplication = (id: string) =>
  useQuery({
    queryKey: hk.app(id),
    queryFn: () => api.health.application(id),
    refetchInterval: (q) => (moving(q.state.data) ? 1500 : false),
  });

export const usePayment = (id: string) =>
  useQuery({
    queryKey: hk.payment(id),
    queryFn: () => api.health.payment(id),
    refetchInterval: (q) =>
      q.state.data && ['processing', 'pending'].includes(q.state.data.status) ? 1000 : false,
  });

export const usePayments = () => useQuery({ queryKey: hk.payments, queryFn: api.health.payments });
export const useMethods = () => useQuery({ queryKey: hk.methods, queryFn: api.health.methods });
export const useSupport = () => useQuery({ queryKey: hk.support, queryFn: api.health.support });
export const useNotices = () => useQuery({ queryKey: hk.notices, queryFn: api.health.notices });

/** The request that needs the patient now, the active plan, and anything overdue. */
export function useHomeState() {
  const apps = useApplications();
  const list = apps.data ?? [];
  const actionable = list.find((a) =>
    [
      'awaiting_patient_consent',
      'approved',
      'awaiting_agreement',
      'awaiting_deposit',
      'more_information',
    ].includes(a.status),
  );
  const inFlight = list.find((a) =>
    [
      'awaiting_assessment',
      'under_review',
      'ready_for_settlement',
      'settlement_processing',
    ].includes(a.status),
  );
  const active = list.find((a) => a.status === 'settled' && a.plan && a.plan.outstanding > 0);
  const overdue = active?.plan?.instalments.find(
    (i) => i.status === 'overdue' || (i.status === 'due' && Date.parse(i.dueDate) < Date.now()),
  );
  return { apps, actionable, inFlight, active, overdue };
}

/** Where to send the patient for the next step of a request. */
export function nextStepHref(a: Application): string {
  switch (a.status) {
    case 'awaiting_patient_consent':
      return `/health/apply/${a.id}/review`;
    case 'approved':
      return `/health/apply/${a.id}/offer`;
    case 'awaiting_agreement':
      return `/health/apply/${a.id}/agreement`;
    case 'awaiting_deposit':
      return `/health/apply/${a.id}/deposit`;
    case 'awaiting_assessment':
      return `/health/apply/${a.id}/assessing`;
    default:
      return `/health/applications/${a.id}`;
  }
}
