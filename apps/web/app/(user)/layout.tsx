import type { ReactNode } from 'react';
import { OnboardingProviders } from '../../lib/onboarding/Providers';

/** Consumer web: TrustLayer Credit and TrustLayer Healthcare under one sign-in. */
export default function UserLayout({ children }: { children: ReactNode }) {
  return <OnboardingProviders>{children}</OnboardingProviders>;
}
