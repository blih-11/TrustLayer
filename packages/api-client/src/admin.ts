import { z } from 'zod';
import {
  adminApplicationSchema,
  adminChallengeSchema,
  adminHospitalSchema,
  adminInstitutionSchema,
  adminLoginResponseSchema,
  adminNoticeSchema,
  adminOverviewSchema,
  adminSettlementSchema,
  adminStaffSchema,
  auditEntrySchema,
  consumerSchema,
  financeSchema,
  repaymentAccountSchema,
  riskSchema,
  type AdminRole,
  type AuditEntry,
  type ReviewDocument,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';

type Decision = {
  decision: 'approve' | 'reject' | 'request_documents' | 'suspend';
  reason?: string;
  documents?: string[];
};

/** Typed client for the internal admin console (PROPOSED /admin/* contracts). */
export function createAdminClient(opts: ClientOptions) {
  const { request } = createHttp(opts);
  const get = <T>(path: string, schema: z.ZodType<T>) =>
    request('GET', path, schema, undefined, true);
  const post = <T>(path: string, schema: z.ZodType<T> | null, body: unknown = {}) =>
    request('POST', path, schema, body, true);
  const review = <T>(kind: 'hospitals' | 'institutions', schema: z.ZodType<T>) => ({
    list: () => get(`/admin/${kind}`, z.array(schema)),
    get: (id: string) => get(`/admin/${kind}/${id}`, schema),
    setDocument: (id: string, name: string, status: ReviewDocument['status']) =>
      post(`/admin/${kind}/${id}/documents`, schema, { name, status }),
    decide: (id: string, body: Decision) => post(`/admin/${kind}/${id}/decision`, schema, body),
  });
  return {
    login: (email: string, password: string) =>
      request('POST', '/admin/auth/login', adminChallengeSchema, { email, password }),
    verify: (challengeId: string, code: string) =>
      request('POST', '/admin/auth/verify', adminLoginResponseSchema, { challengeId, code }),
    logout: () => post<void>('/admin/auth/logout', null),
    me: () => get('/admin/me', z.object({ staff: adminStaffSchema })),
    overview: () => get('/admin/overview', adminOverviewSchema),
    users: (q = '') => get(`/admin/users?q=${encodeURIComponent(q)}`, z.array(consumerSchema)),
    user: (id: string) => get(`/admin/users/${id}`, consumerSchema),
    setUserStatus: (id: string, status: 'active' | 'suspended', reason: string) =>
      post(`/admin/users/${id}/status`, consumerSchema, { status, reason }),
    signUserOut: (id: string) => post(`/admin/users/${id}/sign-out`, consumerSchema),
    hospitals: review('hospitals', adminHospitalSchema),
    institutions: review('institutions', adminInstitutionSchema),
    applications: () => get('/admin/applications', z.array(adminApplicationSchema)),
    application: (id: string) => get(`/admin/applications/${id}`, adminApplicationSchema),
    decideApplication: (
      id: string,
      decision: 'approve' | 'decline' | 'escalate' | 'request_information',
      reason?: string,
    ) => post(`/admin/applications/${id}/decision`, adminApplicationSchema, { decision, reason }),
    assignApplication: (id: string) =>
      post(`/admin/applications/${id}/assign`, adminApplicationSchema),
    settlements: () => get('/admin/settlements', z.array(adminSettlementSchema)),
    settlement: (id: string) => get(`/admin/settlements/${id}`, adminSettlementSchema),
    approveSettlement: (id: string) =>
      post(`/admin/settlements/${id}/approve`, adminSettlementSchema),
    investigate: (
      id: string,
      action: 'start' | 'note' | 'retry' | 'verify_account',
      reason?: string,
    ) => post(`/admin/settlements/${id}/investigate`, adminSettlementSchema, { action, reason }),
    repayments: () => get('/admin/repayments', z.array(repaymentAccountSchema)),
    repayment: (id: string) => get(`/admin/repayments/${id}`, repaymentAccountSchema),
    logContact: (id: string, channel: string, note: string) =>
      post(`/admin/repayments/${id}/contact`, repaymentAccountSchema, { channel, note }),
    arrangement: (id: string, newDate: string, reason: string) =>
      post(`/admin/repayments/${id}/arrangement`, repaymentAccountSchema, { newDate, reason }),
    remind: (id: string) => post(`/admin/repayments/${id}/remind`, repaymentAccountSchema),
    risk: () => get('/admin/risk', riskSchema),
    setLimits: (body: {
      maxPerHospital: number;
      maxPerRequest: number;
      parLimit: number;
      reason: string;
    }) => request('PUT', '/admin/risk/limits', riskSchema, body, true),
    finance: () => get('/admin/finance', financeSchema),
    audit: (kind?: AuditEntry['kind'], exporting = false) =>
      get(
        `/admin/audit?${new URLSearchParams({ ...(kind && { kind }), ...(exporting && { export: '1' }) })}`,
        z.array(auditEntrySchema),
      ),
    staff: () => get('/admin/staff', z.array(adminStaffSchema)),
    updateStaff: (id: string, body: { role?: AdminRole; status?: 'active' | 'disabled' }) =>
      request('PATCH', `/admin/staff/${id}`, adminStaffSchema, body, true),
    notices: () => get('/admin/notices', z.array(adminNoticeSchema)),
    readNotices: () => post<void>('/admin/notices/read', null),
  };
}
export type AdminClient = ReturnType<typeof createAdminClient>;
