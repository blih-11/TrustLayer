'use client';
import type { Branch, HospitalStaff } from '@trustlayer/types';
import { createPortalAuth } from '@trustlayer/ui-web';
import { hospitalApi, isAuthError } from './api';

export type HospitalMe = {
  staff: HospitalStaff;
  hospital: { id: string; name: string; branches: Branch[] };
};

export const hospitalAuth = createPortalAuth<HospitalMe>({
  tokenKey: 'trustlayer.hospital.session.v1',
  me: hospitalApi.me,
  login: hospitalApi.login,
  logout: hospitalApi.logout,
  isAuthError,
});
export const { Providers: HospitalProviders, useSession: useHospitalSession, useMe } = hospitalAuth;
