import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { CheckCircle2, Fingerprint } from 'lucide-react-native';
import { biometricsAvailable, confirmWithBiometrics, useSession } from '@trustlayer/mobile-core';
import { AuthScaffold, Bullet, Button, Card, IconBadge, Text } from '@trustlayer/ui-native';
import { continueToSpaceOnboarding } from './finish';

/** U9 Biometrics set-up */
export function BiometricsSetupScreen() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const setBiometrics = useSession((s) => s.setBiometrics);
  useEffect(() => {
    biometricsAvailable().then(setAvailable);
  }, []);
  const next = () => router.replace('/auth/notifications');
  return (
    <AuthScaffold
      footer={
        <>
          <Button
            label="Enable biometrics"
            disabled={available === false}
            onPress={async () => {
              if (await confirmWithBiometrics('Turn on biometrics for Trustlayer')) {
                await setBiometrics(true);
              }
              next();
            }}
          />
          <Button variant="ghost" label="Not now" onPress={next} />
        </>
      }
    >
      <IconBadge Icon={Fingerprint} tone="success" />
      <Text variant="heading2">Sign in faster with biometrics</Text>
      <Text color="textSecondary">
        Use your fingerprint or face to unlock. Your PIN always works as a backup.
      </Text>
      <Card style={{ gap: 8 }}>
        <Bullet>Biometric data stays on your device</Bullet>
        <Bullet>You can turn this off in Security and settings</Bullet>
      </Card>
      {available === false && (
        <Text variant="small" color="textMuted">
          This device has no fingerprint or face unlock set up.
        </Text>
      )}
    </AuthScaffold>
  );
}

/** U10 Notifications */
export function NotificationsSetupScreen() {
  const next = () => continueToSpaceOnboarding();
  return (
    <AuthScaffold
      footer={
        <>
          <Button
            label="Allow notifications"
            onPress={async () => {
              try {
                await Notifications.requestPermissionsAsync();
              } catch {
                /* not supported here (e.g. web preview) */
              }
              next();
            }}
          />
          <Button variant="ghost" label="Not now" onPress={next} />
        </>
      }
    >
      <Text variant="heading2">Stay informed</Text>
      <Text color="textSecondary">We will only notify you about things that matter.</Text>
      <Card style={{ gap: 10 }}>
        {[
          'Verification updates',
          'Consent and permission changes',
          'Security alerts',
          'Assessment results and payments',
        ].map((s) => (
          <Bullet key={s}>{s}</Bullet>
        ))}
      </Card>
      <Text variant="small" color="textMuted">
        Notifications never show sensitive financial or health details on your lock screen.
      </Text>
    </AuthScaffold>
  );
}

/** F4 / HF4 PIN updated */
export function PinUpdatedScreen() {
  return (
    <AuthScaffold footer={<Button label="Continue" onPress={() => router.replace('/')} />}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 16, paddingTop: 80 }}>
        <IconBadge Icon={CheckCircle2} tone="success" />
        <Text variant="heading2">PIN updated</Text>
        <Text color="textSecondary">
          You can now sign in with your new PIN. For your security we signed you out of other
          devices.
        </Text>
      </View>
    </AuthScaffold>
  );
}
