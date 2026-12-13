import { create } from 'zustand';
import type { Contact, Space } from '@trustlayer/types';

/** Why the user is going through the code → PIN steps. */
export type AuthIntent = 'signUp' | 'signIn' | 'resetPin' | 'resetPassword';

/** Short-lived state while moving through sign-up, sign-in or PIN reset. Not persisted. */
type AuthFlowState = {
  intent: AuthIntent;
  space: Space;
  contact: Contact | null;
  setupToken: string | null;
  hasPin: boolean;
  newPin: string | null;
  /** Set when the user arrived from a hospital's financing link. */
  invite: { hospital: string; request?: string } | null;
  start: (intent: AuthIntent, space: Space) => void;
  setContact: (c: Contact) => void;
  verified: (setupToken: string, hasPin: boolean) => void;
  setNewPin: (pin: string | null) => void;
  setInvite: (invite: { hospital: string; request?: string } | null) => void;
  reset: () => void;
};

export const useAuthFlow = create<AuthFlowState>((set) => ({
  intent: 'signUp',
  space: 'credit',
  contact: null,
  setupToken: null,
  hasPin: false,
  newPin: null,
  invite: null,
  start: (intent, space) => set({ intent, space, contact: null, setupToken: null, newPin: null }),
  setContact: (contact) => set({ contact }),
  verified: (setupToken, hasPin) => set({ setupToken, hasPin }),
  setNewPin: (newPin) => set({ newPin }),
  setInvite: (invite) => set({ invite }),
  reset: () => set({ contact: null, setupToken: null, newPin: null, hasPin: false }),
}));
