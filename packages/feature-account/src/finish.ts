import { router } from 'expo-router';
import type { Contact, PinSetupResponse, Space } from '@trustlayer/types';
import { api, useAuthFlow, useSession } from '@trustlayer/mobile-core';

/** Saves the new session, loads the user's name, and moves on from the PIN step. */
export async function completeAuth(tokens: PinSetupResponse, contact: Contact) {
  const { signIn, setFirstName } = useSession.getState();
  await signIn({ tokens, contact, deviceId: tokens.deviceId });
  try {
    const profile = await api.me.getProfile();
    await setFirstName(profile?.firstName ?? null);
  } catch {
    /* the name is only for greetings */
  }
  const { intent } = useAuthFlow.getState();
  if (intent === 'signUp') router.replace('/auth/biometrics');
  else if (intent === 'resetPin') router.replace('/auth/pin-updated');
  else router.replace('/');
}

/** Where a space's own onboarding starts (each space has its own short setup). */
export const onboardingStart = (space: Space) =>
  space === 'credit' ? '/onboarding/credit/permissions' : '/onboarding/health/details';

/** After the shared account steps, finish this space's setup. */
export function continueToSpaceOnboarding() {
  const { space } = useAuthFlow.getState();
  router.replace(onboardingStart(space));
}
