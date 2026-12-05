'use client';
import { useQuery } from '@tanstack/react-query';
import { adminCan, type AdminArea } from '@trustlayer/types';
import { adminApi } from './api';
import { useMe } from './session';

export const aq = {
  overview: ['a', 'overview'] as const,
  users: (q: string) => ['a', 'users', q] as const,
  user: (id: string) => ['a', 'user', id] as const,
  hospitals: ['a', 'hospitals'] as const,
  hospital: (id: string) => ['a', 'hospital', id] as const,
  institutions: ['a', 'institutions'] as const,
  institution: (id: string) => ['a', 'institution', id] as const,
  applications: ['a', 'applications'] as const,
  application: (id: string) => ['a', 'application', id] as const,
  settlements: ['a', 'settlements'] as const,
  settlement: (id: string) => ['a', 'settlement', id] as const,
  repayments: ['a', 'repayments'] as const,
  repayment: (id: string) => ['a', 'repayment', id] as const,
  risk: ['a', 'risk'] as const,
  finance: ['a', 'finance'] as const,
  audit: (k: string) => ['a', 'audit', k] as const,
  staff: ['a', 'staff'] as const,
  notices: ['a', 'notices'] as const,
};

export const useCan = (area: AdminArea) => adminCan(useMe().staff.role, area);
export const useOverview = () => useQuery({ queryKey: aq.overview, queryFn: adminApi.overview });
export const useSettlements = (enabled = true) =>
  useQuery({
    queryKey: aq.settlements,
    queryFn: adminApi.settlements,
    enabled,
    refetchInterval: (q) =>
      q.state.data?.some(
        (s) =>
          s.status === 'processing' &&
          Date.now() - Date.parse(s.events[s.events.length - 1]?.at ?? s.createdAt) < 60_000,
      )
        ? 3000
        : false,
  });
export const useNotices = () =>
  useQuery({ queryKey: aq.notices, queryFn: adminApi.notices, refetchInterval: 15_000 });
