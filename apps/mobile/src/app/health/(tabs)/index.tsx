import { router } from 'expo-router';
import { HealthHomeScreen } from '@trustlayer/feature-health';

export default function HealthHome() {
  return <HealthHomeScreen onOpenCredit={() => router.replace('/credit')} />;
}
