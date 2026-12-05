import { z } from 'zod';
import {
  askAnswerSchema,
  disputeSchema,
  hospitalAgreementSchema,
  hospitalDashboardSchema,
  hospitalLoginResponseSchema,
  hospitalNoticeSchema,
  hospitalOrgSchema,
  hospitalRequestSchema,
  hospitalStaffSchema,
  hospitalTransactionSchema,
  patientLookupSchema,
  settlementSchema,
  branchSchema,
  type HospitalRole,
  type HospitalStaff,
  type NewHospitalRequest,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';

const message = z.object({ message: z.string() });
export const hospitalReportSchema = z.object({
  days: z.number(),
  settlements: z.array(
    z.object({
      reference: z.string(),
      date: z.string(),
      transactionRef: z.string(),
      amount: z.number(),
      status: z.string(),
    }),
  ),
  adjustments: z.array(
    z.object({
      reference: z.string(),
      type: z.enum(['refund', 'adjustment']),
      amount: z.number(),
      date: z.string(),
    }),
  ),
  differences: z.array(
    z.object({ reference: z.string(), transactionRef: z.string(), issue: z.string() }),
  ),
});
export type HospitalReport = z.infer<typeof hospitalReportSchema>;
export const activitySchema = z.object({
  id: z.string(),
  who: z.string(),
  what: z.string(),
  at: z.string(),
});

/** Typed client for the hospital portal (PROPOSED /hospital/* contracts). */
export function createHospitalClient(opts: ClientOptions) {
  const { request } = createHttp(opts);
  const get = <T>(path: string, schema: z.ZodType<T>) =>
    request('GET', path, schema, undefined, true);
  const post = <T>(path: string, schema: z.ZodType<T> | null, body: unknown = {}) =>
    request('POST', path, schema, body, true);
  return {
    login: (email: string, password: string) =>
      request('POST', '/hospital/auth/login', hospitalLoginResponseSchema, { email, password }),
    logout: () => post<void>('/hospital/auth/logout', null),
    me: () =>
      get(
        '/hospital/me',
        z.object({
          staff: hospitalStaffSchema,
          hospital: z.object({ id: z.string(), name: z.string(), branches: z.array(branchSchema) }),
        }),
      ),
    dashboard: () => get('/hospital/dashboard', hospitalDashboardSchema),
    requests: () => get('/hospital/requests', z.array(hospitalRequestSchema)),
    request: (id: string) => get(`/hospital/requests/${id}`, hospitalRequestSchema),
    lookupPatient: (q: string) =>
      get(`/hospital/patients/lookup?q=${encodeURIComponent(q)}`, patientLookupSchema),
    createRequest: (body: NewHospitalRequest & { patientLabel: string; maskedPhone: string }) =>
      post('/hospital/requests', hospitalRequestSchema, body),
    submitDraft: (id: string) => post(`/hospital/requests/${id}/submit`, hospitalRequestSchema),
    resendLink: (id: string) => post(`/hospital/requests/${id}/resend`, message),
    sendInfo: (id: string, body: { note?: string; documents: string[] }) =>
      post(`/hospital/requests/${id}/info`, hospitalRequestSchema, body),
    cancelRequest: (id: string, reason?: string) =>
      post(`/hospital/requests/${id}/cancel`, hospitalRequestSchema, { reason }),
    settlements: () => get('/hospital/settlements', z.array(settlementSchema)),
    retrySettlement: (id: string) => post(`/hospital/settlements/${id}/retry`, settlementSchema),
    disputes: () => get('/hospital/disputes', z.array(disputeSchema)),
    raiseDispute: (body: {
      settlementId: string;
      issueType: string;
      description: string;
      evidence: string[];
    }) => post('/hospital/disputes', disputeSchema, body),
    transactions: () => get('/hospital/transactions', z.array(hospitalTransactionSchema)),
    reports: (days: number) => get(`/hospital/reports?days=${days}`, hospitalReportSchema),
    staff: () => get('/hospital/staff', z.array(hospitalStaffSchema)),
    activity: () => get('/hospital/activity', z.array(activitySchema)),
    inviteStaff: (body: { email: string; role: HospitalRole; branchId: string | null }) =>
      post('/hospital/staff', hospitalStaffSchema, body),
    updateStaff: (id: string, body: Partial<Pick<HospitalStaff, 'role' | 'branchId' | 'status'>>) =>
      request('PATCH', `/hospital/staff/${id}`, hospitalStaffSchema, body, true),
    resendInvite: (id: string) => post(`/hospital/staff/${id}/resend`, message),
    profile: () => get('/hospital/profile', hospitalOrgSchema),
    requestProfileChange: (text: string) =>
      post('/hospital/profile/change-request', message, { text }),
    agreement: () => get('/hospital/agreement', hospitalAgreementSchema),
    notices: () => get('/hospital/notices', z.array(hospitalNoticeSchema)),
    readNotices: () => post<void>('/hospital/notices/read', null),
    ask: (question: string) => post('/hospital/ask', askAnswerSchema, { question }),
  };
}
export type HospitalClient = ReturnType<typeof createHospitalClient>;
