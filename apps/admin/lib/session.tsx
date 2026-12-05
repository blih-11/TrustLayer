'use client';
import type { AdminStaff } from '@trustlayer/types';
import { createPortalAuth } from '@trustlayer/ui-web';
import { TOKEN_KEY, adminApi, isAuthError } from './api';

export type AdminMe = { staff: AdminStaff };

/**
 * Admin sign-in is two-step: the page calls adminApi.login(email, password) for a challenge,
 * then signIn(challengeId, code) completes it and stores the session.
 */
export const adminAuth = createPortalAuth<AdminMe>({
  tokenKey: TOKEN_KEY,
  me: adminApi.me,
  login: (challengeId, code) => adminApi.verify(challengeId, code),
  logout: adminApi.logout,
  isAuthError,
});
export const { useSession: useAdminSession, useMe } = adminAuth;
