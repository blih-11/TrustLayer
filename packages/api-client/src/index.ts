import {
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
  type PinResetRequest,
  type PinSetupRequest,
  type Profile,
  type RegisterRequest,
  type Space,
  type VerifyRequest,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';

export { ApiRequestError, type ClientOptions } from './http';
export { createMockFetch, mockDemoAccount } from './mock';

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
      refresh: (refreshToken: string) =>
        request('POST', '/auth/refresh', refreshResponseSchema, { refreshToken }),
      logout: (refreshToken: string) =>
        request<void>('POST', '/auth/logout', null, { refreshToken }),
      logoutAll: () => request<void>('POST', '/auth/logout-all', null, undefined, true),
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
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
