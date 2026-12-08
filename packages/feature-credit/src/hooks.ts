import type { Period } from '@trustlayer/types';
import { api, ApiRequestError, useQuery } from '@trustlayer/mobile-core';

export const keys = {
  summary: (p: Period) => ['summary', p] as const,
  sources: ['sources'] as const,
  documents: ['documents'] as const,
  latest: ['analysis', 'latest'] as const,
  analysis: (id: string) => ['analysis', id] as const,
  analyses: ['analyses'] as const,
  reviews: ['reviews'] as const,
  alerts: ['alerts'] as const,
  devices: ['devices'] as const,
  consents: ['consents'] as const,
  identity: ['identity'] as const,
  profile: ['profile'] as const,
};

export const useSummary = (p: Period) =>
  useQuery({ queryKey: keys.summary(p), queryFn: () => api.summary(p) });
export const useSources = () => useQuery({ queryKey: keys.sources, queryFn: api.data.sources });
export const useDocuments = () =>
  useQuery({ queryKey: keys.documents, queryFn: api.documents.list });
export const useAnalyses = () => useQuery({ queryKey: keys.analyses, queryFn: api.analyses.list });
export const useAlerts = () => useQuery({ queryKey: keys.alerts, queryFn: api.alerts.list });
export const useReviews = () => useQuery({ queryKey: keys.reviews, queryFn: api.reviews.list });

/** Latest analysis, or null when there is none yet (404). Polls while one is running. */
export const useLatestAnalysis = () =>
  useQuery({
    queryKey: keys.latest,
    queryFn: async () => {
      try {
        return await api.analyses.latest();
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
