import { Stack } from 'expo-router';
import { SpaceGuard } from '../../components/SpaceGuard';

/** Credit space: the tab bar lives in (tabs); every other screen is pushed on top without it. */
export default function CreditLayout() {
  return (
    <SpaceGuard space="credit">
      <Stack screenOptions={{ headerShown: false }} />
    </SpaceGuard>
  );
}
