import type { ReactNode } from 'react';
import { OnboardingProviders } from '../../lib/onboarding/Providers';

export const metadata = {
  title: { default: 'Register', template: '%s · Register · TrustLayer' },
};

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <OnboardingProviders>{children}</OnboardingProviders>;
}
