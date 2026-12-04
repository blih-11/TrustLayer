import { router } from 'expo-router';
import { CreditHomeScreen } from '@trustlayer/feature-credit';

export default function CreditHome() {
  return <CreditHomeScreen onOpenHealth={() => router.replace('/health')} />;
}
