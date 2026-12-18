import type { Space } from '@trustlayer/types';

type StepKey = 'contact' | 'code' | 'pin' | 'share' | 'profile' | 'connect' | 'details';

const plan: Record<Space, StepKey[]> = {
  credit: ['contact', 'code', 'pin', 'share', 'profile', 'connect'],
  health: ['contact', 'code', 'details'],
};

/** Step bar values for the sign-up screens of each space, or undefined if the step is not counted. */
export function stepFor(space: Space, key: StepKey) {
  const i = plan[space].indexOf(key);
  return i < 0 ? undefined : { step: i + 1, of: plan[space].length };
}
