import { useLocalSearchParams } from 'expo-router';
import { useAuthFlow } from '@trustlayer/mobile-core';
import { CreditWelcomeScreen, HealthEntryScreen } from '@trustlayer/feature-account';

/** I1 (Credit) or P1 (Healthcare). A hospital link opens this with ?hospital=…&request=… */
export default function Start() {
  const { hospital } = useLocalSearchParams<{ hospital?: string }>();
  const space = useAuthFlow((s) => s.space);
  return hospital || space === 'health' ? <HealthEntryScreen /> : <CreditWelcomeScreen />;
}
