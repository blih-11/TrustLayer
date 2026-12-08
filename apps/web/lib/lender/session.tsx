'use client';
import type { LenderStaff } from '@trustlayer/types';
import { createPortalAuth } from '@trustlayer/ui-web';
import { TOKEN_KEY, isAuthError, lenderApi } from './api';

export type LenderMe = { staff: LenderStaff; institution: { id: string; name: string } };

export const lenderAuth = createPortalAuth<LenderMe>({
  tokenKey: TOKEN_KEY,
  me: lenderApi.me,
  login: lenderApi.login,
  logout: lenderApi.logout,
  isAuthError,
});
export const { useSession: useLenderSession, useMe } = lenderAuth;
