'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, flow, session } from './api';
import type { Product } from './ui';

/** Sign-up password, in memory only, so that resending the code does not drop it. */
export const signUp = { password: '' };

/** Turns a verified setup token into a web session, then forgets the flow. */
export async function startSession(setupToken: string) {
  const t = await api.auth.webSession(setupToken);
  session.set(t.accessToken);
  return t;
}

/** Signed-in pages: sends visitors without a session to sign in. */
export function useRequireSession(product: Product) {
  const router = useRouter();
  const has = useSyncExternalStore(
    () => () => {},
    () => !!session.get(),
    () => false,
  );
  useEffect(() => {
    if (!session.get()) router.replace(`/${product}/sign-in`);
  }, [product, router]);
  return has;
}

export function useIdentity(enabled = true) {
  return useQuery({ queryKey: ['identity'], queryFn: api.identity.status, enabled });
}

export function signOut(product: Product) {
  session.clear();
  flow.clear();
  window.location.replace(`/${product}/sign-in`);
}
