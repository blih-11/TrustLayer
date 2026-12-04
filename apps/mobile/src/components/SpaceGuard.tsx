import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { Space } from '@trustlayer/types';
import { api, useAuthFlow, useSession } from '@trustlayer/mobile-core';
import { onboardingStart } from '@trustlayer/feature-account';
import { useTheme } from '@trustlayer/ui-native';

/**
 * Keeps a space behind sign-in, and sends a user who has not set this space up yet
 * through its own short onboarding (no new account, no new sign-in).
 */
export function SpaceGuard({ space, children }: { space: Space; children: ReactNode }) {
  const t = useTheme();
  const status = useSession((s) => s.status);
  const lockReason = useSession((s) => s.lockReason);
  const path = usePathname();
  const enrollments = useQuery({
    queryKey: ['enrollments'],
    queryFn: api.me.enrollments,
    enabled: status === 'signedIn',
  });

  if (status === 'locked')
    return (
      <Redirect
        href={{
          pathname: lockReason === 'expired' ? '/expired' : '/unlock',
          params: { next: path },
        }}
      />
    );
  if (status !== 'signedIn') return <Redirect href="/" />;
  if (enrollments.isPending)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: t.color.backgroundPrimary,
        }}
      >
        <ActivityIndicator color={t.color.brandAccent} />
      </View>
    );
  if (enrollments.data && !enrollments.data[space]) {
    useAuthFlow.getState().start('signUp', space);
    return <Redirect href={onboardingStart(space) as never} />;
  }
  return <>{children}</>;
}

/** Signed-in only, for screens shared by both spaces (account, identity, Ask). */
export function AuthGuard({ children }: { children: ReactNode }) {
  const status = useSession((s) => s.status);
  const lockReason = useSession((s) => s.lockReason);
  const path = usePathname();
  if (status === 'locked')
    return (
      <Redirect
        href={{
          pathname: lockReason === 'expired' ? '/expired' : '/unlock',
          params: { next: path },
        }}
      />
    );
  if (status !== 'signedIn') return <Redirect href="/" />;
  return <>{children}</>;
}
