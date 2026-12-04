import {
  loginResponseSchema,
  meResponseSchema,
  pinSetupResponseSchema,
  refreshResponseSchema,
  registerResponseSchema,
  verifyResponseSchema,
  type LoginRequest,
  type PinSetupRequest,
  type RegisterRequest,
  type VerifyRequest,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http.js';

export { ApiRequestError, type ClientOptions } from './http.js';

/** Typed client for the TrustLayer API. Every app calls these, never raw URLs. */
export function createApiClient(opts: ClientOptions) {
  const { request } = createHttp(opts);

  return {
    auth: {
      register: (body: RegisterRequest) =>
        request('POST', '/auth/register', registerResponseSchema, body),
      verify: (body: VerifyRequest) => request('POST', '/auth/verify', verifyResponseSchema, body),
      setPin: (body: PinSetupRequest) => request('POST', '/auth/pin', pinSetupResponseSchema, body),
      login: (body: LoginRequest) => request('POST', '/auth/login', loginResponseSchema, body),
      refresh: (refreshToken: string) =>
        request('POST', '/auth/refresh', refreshResponseSchema, { refreshToken }),
      logout: (refreshToken: string) =>
        request<void>('POST', '/auth/logout', null, { refreshToken }),
      logoutAll: () => request<void>('POST', '/auth/logout-all', null, undefined, true),
    },
    me: {
      get: () => request('GET', '/me', meResponseSchema, undefined, true),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
