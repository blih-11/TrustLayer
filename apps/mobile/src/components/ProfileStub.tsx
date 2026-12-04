import { router } from 'expo-router';
import { useSession } from '@trustlayer/mobile-core';
import { Button, Screen, Text } from '@trustlayer/ui-native';

/** Until the full profile screens land: identity and sign-out, so every flow can be tested. */
export function ProfileStub() {
  const { firstName, lock, signOut } = useSession();
  return (
    <Screen>
      <Text variant="heading2">{firstName ?? 'Profile'}</Text>
      <Text color="textSecondary">Full profile, consent and security screens come next.</Text>
      <Button variant="outline" label="Verify identity" onPress={() => router.push('/identity')} />
      <Button
        variant="outline"
        label="Lock app"
        onPress={async () => {
          await lock();
          router.replace('/');
        }}
      />
      <Button
        variant="danger"
        label="Sign out of this device"
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
      />
    </Screen>
  );
}
