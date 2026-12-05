'use client';
import { useQuery } from '@tanstack/react-query';
import { lenderCan, type LenderArea } from '@trustlayer/types';
import { lenderApi } from './api';
import { useMe } from './session';

export const lq = {
  dashboard: ['l', 'dashboard'] as const,
  assessments: ['l', 'assessments'] as const,
  assessment: (id: string) => ['l', 'assessment', id] as const,
  report: (id: string) => ['l', 'report', id] as const,
  api: ['l', 'api'] as const,
  logs: (s: string) => ['l', 'logs', s] as const,
  billing: ['l', 'billing'] as const,
  team: ['l', 'team'] as const,
  institution: ['l', 'institution'] as const,
  notices: ['l', 'notices'] as const,
};

const moving = ['awaiting_consent', 'in_progress'];
export const useCan = (area: LenderArea) => lenderCan(useMe().staff.role, area);
export const useAssessments = (enabled = true) =>
  useQuery({
    queryKey: lq.assessments,
    queryFn: lenderApi.assessments,
    enabled,
    refetchInterval: (q) =>
      q.state.data?.some(
        (a) => moving.includes(a.status) && Date.now() - Date.parse(a.requestedAt) < 3_600_000,
      )
        ? 3000
        : false,
  });
export const useAssessment = (id: string) =>
  useQuery({
    queryKey: lq.assessment(id),
    queryFn: () => lenderApi.assessment(id),
    refetchInterval: (q) => (q.state.data && moving.includes(q.state.data.status) ? 3000 : false),
  });
export const useNotices = () =>
  useQuery({ queryKey: lq.notices, queryFn: lenderApi.notices, refetchInterval: 15_000 });
