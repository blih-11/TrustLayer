import { z } from 'zod';
import {
  apiKeySchema,
  apiLogSchema,
  apiOverviewSchema,
  askAnswerSchema,
  assessmentSchema,
  billingSchema,
  institutionSchema,
  lenderDashboardSchema,
  lenderLoginResponseSchema,
  lenderNoticeSchema,
  lenderStaffSchema,
  reportSchema,
  type Institution,
  type LenderRole,
  type LenderStaff,
  type NewAssessment,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';

const message = z.object({ message: z.string() });
const webhookSchema = apiOverviewSchema.shape.webhook;

/** Typed client for the lender dashboard (PROPOSED /lender/* contracts). */
export function createLenderClient(opts: ClientOptions) {
  const { request } = createHttp(opts);
  const get = <T>(path: string, schema: z.ZodType<T>) =>
    request('GET', path, schema, undefined, true);
  const post = <T>(path: string, schema: z.ZodType<T> | null, body: unknown = {}) =>
    request('POST', path, schema, body, true);
  return {
    login: (email: string, password: string) =>
      request('POST', '/lender/auth/login', lenderLoginResponseSchema, { email, password }),
    logout: () => post<void>('/lender/auth/logout', null),
    me: () =>
      get(
        '/lender/me',
        z.object({
          staff: lenderStaffSchema,
          institution: z.object({ id: z.string(), name: z.string() }),
        }),
      ),
    dashboard: () => get('/lender/dashboard', lenderDashboardSchema),
    assessments: () => get('/lender/assessments', z.array(assessmentSchema)),
    assessment: (id: string) => get(`/lender/assessments/${id}`, assessmentSchema),
    createAssessment: (body: NewAssessment) => post('/lender/assessments', assessmentSchema, body),
    resendConsent: (id: string) => post(`/lender/assessments/${id}/resend`, message),
    requestAgain: (id: string) => post(`/lender/assessments/${id}/request-again`, assessmentSchema),
    closeAssessment: (id: string) => post(`/lender/assessments/${id}/close`, assessmentSchema),
    report: (id: string) => get(`/lender/assessments/${id}/report`, reportSchema),
    reportRequest: (id: string, kind: 'correction' | 'human_review', note: string) =>
      post(`/lender/assessments/${id}/report/requests`, reportSchema, { kind, note }),
    stopUsingData: (id: string) =>
      post(`/lender/assessments/${id}/consent/revoke`, assessmentSchema),
    api: () => get('/lender/api', apiOverviewSchema),
    logs: (status?: 'errors' | 'success') =>
      get(`/lender/api/logs${status ? `?status=${status}` : ''}`, z.array(apiLogSchema)),
    rotateKey: (env: 'production' | 'sandbox') =>
      post(`/lender/api/keys/${env}`, z.object({ key: apiKeySchema, secret: z.string() })),
    updateWebhook: (url: string) =>
      request('PUT', '/lender/api/webhook', webhookSchema, { url }, true),
    testWebhook: () => post('/lender/api/webhook/test', message),
    billing: () => get('/lender/billing', billingSchema),
    payInvoice: (id: string) => post(`/lender/billing/invoices/${id}/pay`, billingSchema),
    updateBilling: (body: { email: string; cardLast4?: string }) =>
      request('PUT', '/lender/billing/details', billingSchema, body, true),
    team: () => get('/lender/team', z.array(lenderStaffSchema)),
    invite: (body: { name?: string; email: string; role: LenderRole }) =>
      post('/lender/team', lenderStaffSchema, body),
    updateMember: (id: string, body: Partial<Pick<LenderStaff, 'role' | 'status'>>) =>
      request('PATCH', `/lender/team/${id}`, lenderStaffSchema, body, true),
    resendInvite: (id: string) => post(`/lender/team/${id}/resend`, message),
    institution: () => get('/lender/institution', institutionSchema),
    updateInstitution: (
      body: Partial<Pick<Institution, 'contactEmail' | 'contactPhone' | 'dataProtectionOfficer'>>,
    ) => request('PATCH', '/lender/institution', institutionSchema, body, true),
    notices: () => get('/lender/notices', z.array(lenderNoticeSchema)),
    readNotices: () => post<void>('/lender/notices/read', null),
    ask: (question: string, reference?: string) =>
      post('/lender/ask', askAnswerSchema, { question, reference }),
  };
}
export type LenderClient = ReturnType<typeof createLenderClient>;
