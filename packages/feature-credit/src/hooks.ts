import { create } from 'zustand';
import type { FinancialProfile, Period } from '@trustlayer/types';
import { api, ApiRequestError, useQuery } from '@trustlayer/mobile-core';

/** Which profile Home and Result are showing. Personal and business stay separate. */
export const useProfileView = create<{
  profile: FinancialProfile;
  setProfile: (p: FinancialProfile) => void;
}>((set) => ({ profile: 'personal', setProfile: (profile) => set({ profile }) }));

export const keys = {
  summary: (p: Period, f: FinancialProfile) => ['summary', p, f] as const,
  review: (f: FinancialProfile) => ['review', f] as const,
  records: ['records'] as const,
  financialProfiles: ['financialProfiles'] as const,
  sources: ['sources'] as const,
  documents: ['documents'] as const,
  latest: (f: FinancialProfile) => ['analysis', 'latest', f] as const,
  analysis: (id: string) => ['analysis', id] as const,
  analyses: ['analyses'] as const,
  reviews: ['reviews'] as const,
  alerts: ['alerts'] as const,
  devices: ['devices'] as const,
  consents: ['consents'] as const,
  identity: ['identity'] as const,
  profile: ['profile'] as const,
};

export const useSummary = (p: Period, f: FinancialProfile = 'personal') =>
  useQuery({ queryKey: keys.summary(p, f), queryFn: () => api.summary(p, f) });
export const useReview = (f: FinancialProfile) =>
  useQuery({ queryKey: keys.review(f), queryFn: () => api.transactions.review(f) });
export const useRecords = () => useQuery({ queryKey: keys.records, queryFn: api.records.list });
export const useFinancialProfiles = () =>
  useQuery({ queryKey: keys.financialProfiles, queryFn: api.financialProfiles.get });
export const useSources = () => useQuery({ queryKey: keys.sources, queryFn: api.data.sources });
export const useDocuments = () =>
  useQuery({ queryKey: keys.documents, queryFn: api.documents.list });
export const useAnalyses = () => useQuery({ queryKey: keys.analyses, queryFn: api.analyses.list });
export const useAlerts = () => useQuery({ queryKey: keys.alerts, queryFn: api.alerts.list });
export const useReviews = () => useQuery({ queryKey: keys.reviews, queryFn: api.reviews.list });

/** Latest analysis, or null when there is none yet (404). Polls while one is running. */
export const useLatestAnalysis = (f: FinancialProfile = 'personal') =>
  useQuery({
    queryKey: keys.latest(f),
    queryFn: async () => {
      try {
        return await api.analyses.latest(f);
      } catch (e) {
        if (e instanceof ApiRequestError && e.status === 404) return null;
        throw e;
      }
    },
    refetchInterval: (q) => (q.state.data?.status === 'in_progress' ? 2000 : false),
  });

export const useAnalysis = (id: string) =>
  useQuery({
    queryKey: keys.analysis(id),
    queryFn: () => api.analyses.get(id),
    refetchInterval: (q) => (q.state.data?.status === 'in_progress' ? 2000 : false),
  });
