import { Stack } from 'expo-router';
import { SpaceGuard } from '../../components/SpaceGuard';

/** Healthcare space: the tab bar lives in (tabs); every other screen is pushed on top without it. */
export default function HealthLayout() {
  return (
    <SpaceGuard space="health">
      <Stack screenOptions={{ headerShown: false }} />
    </SpaceGuard>
  );
}
