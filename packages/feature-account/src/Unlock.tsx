import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Fingerprint, Lock, LogOut } from 'lucide-react-native';
import {
  api,
  ApiRequestError,
  confirmWithBiometrics,
  errorMessage,
  initialSpace,
  useAuthFlow,
  useProfilePhoto,
  useSession,
} from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Avatar,
  Bullet,
  Button,
  Card,
  IconBadge,
  Text,
  useTheme,
} from '@trustlayer/ui-native';
import { PinEntry } from './PinEntry';

/** SI4 Biometrics · SI5 Enter PIN · SI6 Wrong PIN (known device) */
export function UnlockScreen() {
  const t = useTheme();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const resume = () => router.replace((next && next.startsWith('/') ? next : '/') as never);
  const session = useSession();
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const tried = useRef(false);
  const name = session.firstName ?? '';
  const photo = useProfilePhoto((s) => s.uri);

  const unlockWith = async (pin: string): Promise<string | void> => {
    try {
      const tokens = await api.auth.login({
        ...session.contact!,
        deviceId: session.deviceId!,
        pin,
      });
      await session.signIn({
        tokens: { ...tokens },
        contact: session.contact!,
        deviceId: session.deviceId!,
      });
      resume();
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 423) {
        router.replace({
          pathname: '/locked',
          params: { retry: String(e.retryAfterSeconds ?? 900) },
        });
        return;
      }
      if (e instanceof ApiRequestError && e.status === 401) {
        const left = (attemptsLeft ?? 5) - 1;
        setAttemptsLeft(left);
        return left > 0
          ? `Incorrect PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.`
          : 'Incorrect PIN.';
      }
      return errorMessage(e);
    }
  };

  // Biometrics only confirm presence; the stored refresh token restores the session.
  const unlockWithBiometrics = async () => {
    if (!(await confirmWithBiometrics(`Unlock Trustlayer${name ? `, ${name}` : ''}`))) return;
    if (!session.refreshToken) return;
    try {
      const tokens = await api.auth.refresh(session.refreshToken);
      await session.signIn({ tokens, contact: session.contact!, deviceId: session.deviceId! });
      resume();
    } catch {
      /* fall back to PIN */
    }
  };

  useEffect(() => {
    if (session.biometrics && !tried.current) {
      tried.current = true;
      unlockWithBiometrics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <PinEntry
      title="Enter your PIN"
      subtitle={name ? `Welcome back, ${name}.` : 'Welcome back.'}
      above={
        <View style={{ alignItems: 'center', paddingTop: 12 }}>
          <Avatar name={name || 'T L'} size={56} source={photo ? { uri: photo } : null} />
        </View>
      }
      onComplete={unlockWith}
      leftKey={
        session.biometrics ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use biometrics"
            onPress={unlockWithBiometrics}
          >
            <Fingerprint color={t.color.brandAccent} size={26} />
          </Pressable>
        ) : undefined
      }
      below={
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Button
            variant="ghost"
            fullWidth={false}
            label="Forgot PIN?"
            onPress={() => {
              useAuthFlow.getState().start('resetPin', initialSpace);
              useAuthFlow.getState().setContact(session.contact!);
              router.push('/auth/contact');
            }}
          />
          <Button
            variant="ghost"
            fullWidth={false}
            label="Not you? Use a different account"
            onPress={async () => {
              await session.signOut();
              router.replace('/');
            }}
          />
        </View>
      }
    />
  );
}

/** SI8 / HSI8 Account temporarily locked */
export function LockedScreen() {
  const { retry } = useLocalSearchParams<{ retry?: string }>();
  const minutes = Math.max(1, Math.ceil(Number(retry ?? 900) / 60));
  const space = initialSpace;
  return (
    <AuthScaffold
      onBack={() => router.replace('/')}
      footer={
        <>
          <Button
            label="Reset PIN"
            onPress={() => {
              useAuthFlow.getState().start('resetPin', space);
              router.replace('/auth/contact');
            }}
          />
          <Button variant="ghost" label="Contact support" onPress={() => router.push('/support')} />
        </>
      }
    >
      <IconBadge Icon={Lock} tone="warning" />
      <Text variant="heading2">Your account is temporarily locked</Text>
      <Text color="textSecondary">
        We paused sign-in to keep your account safe after several unsuccessful attempts. Your
        information is safe.
      </Text>
      <Card style={{ gap: 8 }}>
        <Bullet>Reset your PIN to sign in now</Bullet>
        <Bullet>{`Or wait about ${minutes} minutes and try again`}</Bullet>
      </Card>
    </AuthScaffold>
  );
}

/** SI9 / HSI9 Session expired */
export function SessionExpiredScreen() {
  return (
    <AuthScaffold
      footer={<Button label="Sign in again" onPress={() => router.replace('/unlock')} />}
    >
      <View style={{ gap: 16, paddingTop: 40 }}>
        <IconBadge Icon={LogOut} tone="neutral" />
        <Text variant="heading2">You were signed out</Text>
        <Text color="textSecondary">
          For your security we sign you out after a period of inactivity. Nothing was lost.
        </Text>
      </View>
    </AuthScaffold>
  );
}
