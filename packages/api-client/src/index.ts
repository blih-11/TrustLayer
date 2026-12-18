import { z } from 'zod';
import {
  applicationSchema,
  requestPreviewSchema,
  healthNoticeSchema,
  hospitalSchema,
  payMethodSchema,
  paymentSchema,
  supportRequestSchema,
  type PayMethod,
  type Payment,
  type SupportRequest,
  alertSchema,
  analysisRowSchema,
  analysisSchema,
  askAnswerSchema,
  dataSourceSchema,
  deviceSchema,
  documentSchema,
  providerSchema,
  reviewSchema,
  summarySchema,
  financialProfilesSchema,
  manualRecordSchema,
  reviewListSchema,
  reviewTransactionSchema,
  type AnswerKind,
  type FinancialProfile,
  type FinancialProfiles,
  type ManualRecord,
  type DocumentType,
  type ExtractedField,
  type Period,
  bvnStartResponseSchema,
  consentListSchema,
  consentSchema,
  enrollmentsSchema,
  identityStatusSchema,
  loginResponseSchema,
  meResponseSchema,
  ninLookupResponseSchema,
  pinSetupResponseSchema,
  profileSchema,
  refreshResponseSchema,
  registerResponseSchema,
  verifyResponseSchema,
  type ConsentPurpose,
  type DeviceTrustRequest,
  type LoginRequest,
  type PasswordLoginRequest,
  type PasswordResetRequest,
  type Contact,
  type PinResetRequest,
  type PinSetupRequest,
  type Profile,
  type RegisterRequest,
  type Space,
  type VerifyRequest,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';

export { ApiRequestError, type ClientOptions } from './http';
export { createMockFetch, mockDemoAccount, type MockStorage } from './mock';

/** Typed client for the TrustLayer API. Every app calls these, never raw URLs. */
export function createApiClient(opts: ClientOptions) {
  const { request } = createHttp(opts);

  return {
    auth: {
      register: (body: RegisterRequest) =>
        request('POST', '/auth/register', registerResponseSchema, body),
      verify: (body: VerifyRequest) => request('POST', '/auth/verify', verifyResponseSchema, body),
      setPin: (body: PinSetupRequest) => request('POST', '/auth/pin', pinSetupResponseSchema, body),
      /** PROPOSED */
      trustDevice: (body: DeviceTrustRequest) =>
        request('POST', '/auth/device', pinSetupResponseSchema, body),
      /** PROPOSED */
      resetPin: (body: PinResetRequest) =>
        request('POST', '/auth/pin/reset', pinSetupResponseSchema, body),
      login: (body: LoginRequest) => request('POST', '/auth/login', loginResponseSchema, body),
      /** PROPOSED: email or phone with password (Credit). */
      passwordLogin: (body: PasswordLoginRequest) =>
        request('POST', '/auth/login/password', verifyResponseSchema, body),
      /** PROPOSED: sends a reset code if the account exists. Verify it with auth.verify. */
      forgotPassword: (body: Contact) =>
        request('POST', '/auth/password/forgot', registerResponseSchema, body),
      /** PROPOSED */
      resetPassword: (body: PasswordResetRequest) =>
        request<void>('POST', '/auth/password/reset', null, body),
      /** PROPOSED: web sign-in without a device PIN. */
      webSession: (setupToken: string) =>
        request('POST', '/auth/web-session', loginResponseSchema, { setupToken }),
      /** PROPOSED: confirm a sensitive action with the PIN. */
      stepUp: (pin: string) => request<void>('POST', '/auth/step-up', null, { pin }, true),
      refresh: (refreshToken: string) =>
        request('POST', '/auth/refresh', refreshResponseSchema, { refreshToken }),
      logout: (refreshToken: string) =>
        request<void>('POST', '/auth/logout', null, { refreshToken }),
      logoutAll: () => request<void>('POST', '/auth/logout-all', null, undefined, true),
      /** PROPOSED */
      changePin: (currentPin: string, newPin: string) =>
        request<void>('POST', '/auth/pin/change', null, { currentPin, newPin }, true),
    },
    me: {
      get: () => request('GET', '/me', meResponseSchema, undefined, true),
      /** PROPOSED */
      getProfile: () => request('GET', '/me/profile', profileSchema.nullable(), undefined, true),
      /** PROPOSED */
      updateProfile: (body: Profile) => request('PATCH', '/me/profile', profileSchema, body, true),
      /** PROPOSED */
      enrollments: () => request('GET', '/me/enrollments', enrollmentsSchema, undefined, true),
      /** PROPOSED */
      enroll: (space: Space) =>
        request('POST', `/me/enrollments/${space}`, enrollmentsSchema, {}, true),
    },
    /** PROPOSED */
    consents: {
      list: () => request('GET', '/consents', consentListSchema, undefined, true),
      update: (purpose: ConsentPurpose, granted: boolean) =>
        request('PUT', `/consents/${purpose}`, consentSchema, { granted }, true),
    },
    /** PROPOSED */
    identity: {
      status: () => request('GET', '/identity', identityStatusSchema, undefined, true),
      lookupNin: (nin: string) =>
        request('POST', '/identity/nin', ninLookupResponseSchema, { nin }, true),
      confirmNin: (confirmed: boolean) =>
        request('POST', '/identity/nin/confirm', identityStatusSchema, { confirmed }, true),
      startBvn: (bvn: string) =>
        request('POST', '/identity/bvn', bvnStartResponseSchema, { bvn }, true),
      verifyBvn: (code: string) =>
        request('POST', '/identity/bvn/verify', identityStatusSchema, { code }, true),
    },
    /** PROPOSED: Credit space */
    data: {
      sources: () => request('GET', '/data/sources', z.array(dataSourceSchema), undefined, true),
      providers: () => request('GET', '/data/providers', z.array(providerSchema), undefined, true),
      connect: (providerId: string) =>
        request('POST', '/data/connections', dataSourceSchema, { providerId }, true),
      disconnect: (sourceId: string) =>
        request<void>('DELETE', `/data/sources/${sourceId}`, null, undefined, true),
    },
    documents: {
      list: () => request('GET', '/documents', z.array(documentSchema), undefined, true),
      upload: (files: Array<{ name: string; type: DocumentType; sizeKb: number }>) =>
        request('POST', '/documents', z.array(documentSchema), { files }, true),
      update: (id: string, body: { fields?: ExtractedField[]; confirm?: boolean }) =>
        request('PATCH', `/documents/${id}`, documentSchema, body, true),
      remove: (id: string) => request<void>('DELETE', `/documents/${id}`, null, undefined, true),
    },
    summary: (period: Period, profile: FinancialProfile = 'personal') =>
      request(
        'GET',
        `/summary?period=${period}&profile=${profile}`,
        summarySchema,
        undefined,
        true,
      ),
    /** PROPOSED: personal and business profiles (I3b). */
    financialProfiles: {
      get: () => request('GET', '/me/financial-profiles', financialProfilesSchema, undefined, true),
      set: (body: FinancialProfiles) =>
        request('PUT', '/me/financial-profiles', financialProfilesSchema, body, true),
    },
    /** PROPOSED: payments the user explains or confirms (T1–T4). */
    transactions: {
      review: (profile: FinancialProfile) =>
        request(
          'GET',
          `/transactions/review?profile=${profile}`,
          reviewListSchema,
          undefined,
          true,
        ),
      answer: (id: string, kind: AnswerKind, applyToSender: boolean) =>
        request(
          'POST',
          `/transactions/${id}/answer`,
          reviewTransactionSchema,
          { kind, applyToSender },
          true,
        ),
      confirm: (id: string, correct: boolean) =>
        request('POST', `/transactions/${id}/confirm`, reviewTransactionSchema, { correct }, true),
    },
    /** PROPOSED: records the user adds by hand (D1, D2). */
    records: {
      list: () => request('GET', '/records', z.array(manualRecordSchema), undefined, true),
      create: (body: Omit<ManualRecord, 'id'>) =>
        request('POST', '/records', manualRecordSchema, body, true),
    },
    analyses: {
      list: () => request('GET', '/analyses', z.array(analysisRowSchema), undefined, true),
      latest: (profile: FinancialProfile = 'personal') =>
        request('GET', `/analyses/latest?profile=${profile}`, analysisSchema, undefined, true),
      get: (id: string) => request('GET', `/analyses/${id}`, analysisSchema, undefined, true),
      start: (sourceIds: string[]) =>
        request('POST', '/analyses', analysisSchema, { sourceIds, consent: true }, true),
      markUnusual: (id: string, itemId: string, status: 'expected' | 'reported') =>
        request('POST', `/analyses/${id}/unusual/${itemId}`, analysisSchema, { status }, true),
    },
    reviews: {
      list: () => request('GET', '/reviews', z.array(reviewSchema), undefined, true),
      create: (body: { topic: string; description: string; analysisId?: string }) =>
        request('POST', '/reviews', reviewSchema, body, true),
    },
    alerts: {
      list: () => request('GET', '/alerts', z.array(alertSchema), undefined, true),
      read: (id: string) => request<void>('POST', `/alerts/${id}/read`, null, {}, true),
      respond: (id: string, response: 'it_was_me' | 'secure_account') =>
        request<void>('POST', `/alerts/${id}/respond`, null, { response }, true),
    },
    devices: {
      list: () => request('GET', '/me/devices', z.array(deviceSchema), undefined, true),
      remove: (id: string) => request<void>('DELETE', `/me/devices/${id}`, null, undefined, true),
    },
    account: {
      exportData: () => request('POST', '/me/export', z.object({ message: z.string() }), {}, true),
      remove: () => request<void>('DELETE', '/me', null, undefined, true),
    },
    /** PROPOSED: Healthcare space */
    health: {
      hospitals: (q = '', near = false) =>
        request(
          'GET',
          `/health/hospitals?q=${encodeURIComponent(q)}${near ? '&near=1' : ''}`,
          z.array(hospitalSchema),
          undefined,
          true,
        ),
      hospital: (id: string) =>
        request('GET', `/health/hospitals/${id}`, hospitalSchema, undefined, true),
      askToJoin: (name: string, city: string) =>
        request(
          'POST',
          '/health/hospital-requests',
          z.object({ message: z.string() }),
          { name, city },
          true,
        ),
      /** PROPOSED: what a hospital link shows before sign-in. */
      requestPreview: (reference: string) =>
        request('GET', `/health/requests/${encodeURIComponent(reference)}`, requestPreviewSchema),
      /** PROPOSED: attach the hospital's request to the signed-in patient. */
      claimRequest: (reference: string) =>
        request(
          'POST',
          `/health/requests/${encodeURIComponent(reference)}/claim`,
          applicationSchema,
          {},
          true,
        ),
      applications: () =>
        request('GET', '/health/applications', z.array(applicationSchema), undefined, true),
      application: (id: string) =>
        request('GET', `/health/applications/${id}`, applicationSchema, undefined, true),
      start: (hospitalId: string, billReference: string, branch?: string) =>
        request(
          'POST',
          '/health/applications',
          applicationSchema,
          { hospitalId, billReference, branch },
          true,
        ),
      consent: (id: string, granted: boolean) =>
        request('POST', `/health/applications/${id}/consent`, applicationSchema, { granted }, true),
      /** Link the patient's TrustLayer Credit profile to this request. Pass providerId to set the
       * profile up first by connecting that bank (via Mono); omit it to link the existing profile. */
      linkProfile: (id: string, providerId?: string) =>
        request(
          'POST',
          `/health/applications/${id}/link-profile`,
          applicationSchema,
          providerId ? { providerId } : {},
          true,
        ),
      connectBank: (id: string, providerId: string) =>
        request('POST', `/health/applications/${id}/bank`, applicationSchema, { providerId }, true),
      assess: (id: string) =>
        request('POST', `/health/applications/${id}/assess`, applicationSchema, {}, true),
      respondToOffer: (id: string, accept: boolean) =>
        request('POST', `/health/applications/${id}/offer`, applicationSchema, { accept }, true),
      acceptAgreement: (id: string) =>
        request('POST', `/health/applications/${id}/agreement`, applicationSchema, {}, true),
      sendInfo: (id: string, text: string) =>
        request('POST', `/health/applications/${id}/info`, applicationSchema, { text }, true),
      cancel: (id: string) =>
        request('POST', `/health/applications/${id}/cancel`, applicationSchema, {}, true),
      pay: (body: {
        applicationId: string;
        kind: Payment['kind'];
        amount: number;
        method: Payment['method'];
      }) => request('POST', '/health/payments', paymentSchema, body, true),
      payments: () => request('GET', '/health/payments', z.array(paymentSchema), undefined, true),
      payment: (id: string) =>
        request('GET', `/health/payments/${id}`, paymentSchema, undefined, true),
      methods: () =>
        request('GET', '/health/pay-methods', z.array(payMethodSchema), undefined, true),
      addMethod: (body: Pick<PayMethod, 'kind' | 'label' | 'detail'>) =>
        request('POST', '/health/pay-methods', payMethodSchema, body, true),
      removeMethod: (id: string) =>
        request<void>('DELETE', `/health/pay-methods/${id}`, null, undefined, true),
      setDefaultMethod: (id: string) =>
        request('POST', `/health/pay-methods/${id}/default`, z.array(payMethodSchema), {}, true),
      support: () =>
        request('GET', '/health/support', z.array(supportRequestSchema), undefined, true),
      contactSupport: (body: { subject: string; text: string; kind?: SupportRequest['kind'] }) =>
        request('POST', '/health/support', supportRequestSchema, body, true),
      notices: () =>
        request('GET', '/health/notices', z.array(healthNoticeSchema), undefined, true),
      readNotices: () => request<void>('POST', '/health/notices/read', null, {}, true),
    },
    ask: (question: string, space: 'credit' | 'health') =>
      request('POST', '/ask', askAnswerSchema, { question, space }, true),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export {
  createHospitalClient,
  hospitalReportSchema,
  type HospitalClient,
  type HospitalReport,
} from './hospital';
export { createHospitalMockFetch, mockHospitalAccounts } from './mockHospital';
export { createLenderClient, type LenderClient } from './lender';
export { createLenderMockFetch, mockLenderAccounts } from './mockLender';
export { createAdminClient, type AdminClient } from './admin';
export { createAdminMockFetch, mockAdminAccounts } from './mockAdmin';
export {
  createOnboardingClient,
  createOnboardingMockFetch,
  type OnboardingClient,
} from './onboarding';
