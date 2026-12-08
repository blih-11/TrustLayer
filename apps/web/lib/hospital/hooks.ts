'use client';
import { useQuery } from '@tanstack/react-query';
import { canOpen, type HospitalArea } from '@trustlayer/types';
import { hospitalApi } from './api';
import { useMe } from './session';

export const hq = {
  dashboard: ['h', 'dashboard'] as const,
  requests: ['h', 'requests'] as const,
  request: (id: string) => ['h', 'request', id] as const,
  settlements: ['h', 'settlements'] as const,
  transactions: ['h', 'transactions'] as const,
  disputes: ['h', 'disputes'] as const,
  reports: (days: number) => ['h', 'reports', days] as const,
  staff: ['h', 'staff'] as const,
  activity: ['h', 'activity'] as const,
  profile: ['h', 'profile'] as const,
  agreement: ['h', 'agreement'] as const,
  notices: ['h', 'notices'] as const,
};

/** Statuses that change without the hospital doing anything. */
const moving = [
  'awaiting_patient_consent',
  'awaiting_assessment',
  'awaiting_agreement',
  'settlement_processing',
];

export function useCan(area: HospitalArea) {
  return canOpen(useMe().staff.role, area);
}

export const useRequests = (enabled = true) =>
  useQuery({
    queryKey: hq.requests,
    queryFn: hospitalApi.requests,
    enabled,
    refetchInterval: (q) => (q.state.data?.some((r) => moving.includes(r.status)) ? 4000 : false),
  });
export const useRequest = (id: string) =>
  useQuery({
    queryKey: hq.request(id),
    queryFn: () => hospitalApi.request(id),
    refetchInterval: (q) => (q.state.data && moving.includes(q.state.data.status) ? 3000 : false),
  });
export const useSettlements = (enabled = true) =>
  useQuery({
    queryKey: hq.settlements,
    queryFn: hospitalApi.settlements,
    enabled,
    refetchInterval: (q) => (q.state.data?.some((s) => s.status === 'processing') ? 3000 : false),
  });
export const useDashboard = (enabled = true) =>
  useQuery({ queryKey: hq.dashboard, queryFn: hospitalApi.dashboard, enabled });
export const useNotices = () =>
  useQuery({ queryKey: hq.notices, queryFn: hospitalApi.notices, refetchInterval: 15_000 });
