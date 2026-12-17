import { create } from 'zustand';
import type { Contact, TokenPair } from '@trustlayer/types';
import { secureStorage } from './storage';
import { useProfilePhoto } from './photo';

const KEY = 'trustlayer.session.v1';

/**
 * signedOut: nobody on this device yet (show intro / sign in).
 * locked:    a known user on this device; unlock with PIN or biometrics.
 * signedIn:  tokens in hand.
 */
export type SessionStatus = 'loading' | 'signedOut' | 'locked' | 'signedIn';

type Saved = {
  contact: Contact;
  deviceId: string;
  refreshToken: string | null;
  firstName: string | null;
  biometrics: boolean;
};

type SessionState = {
  status: SessionStatus;
  /** Why the session is locked: the app was reopened, or the server ended the session. */
  lockReason: 'reopen' | 'expired' | null;
  contact: Contact | null;
  deviceId: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  firstName: string | null;
  biometrics: boolean;
  hydrate: () => Promise<void>;
  signIn: (p: { tokens: TokenPair; contact: Contact; deviceId: string }) => Promise<void>;
  setTokens: (tokens: TokenPair) => Promise<void>;
  setFirstName: (name: string | null) => Promise<void>;
  setBiometrics: (on: boolean) => Promise<void>;
  /** Keep the user on this device but require PIN (e.g. session expired, app reopened). */
  lock: (reason?: 'reopen' | 'expired') => Promise<void>;
  /** Forget the user on this device. */
  signOut: () => Promise<void>;
};

const persist = (s: SessionState) =>
  s.contact && s.deviceId
    ? secureStorage.set(
        KEY,
        JSON.stringify({
          contact: s.contact,
          deviceId: s.deviceId,
          refreshToken: s.refreshToken,
          firstName: s.firstName,
          biometrics: s.biometrics,
        } satisfies Saved),
      )
    : secureStorage.remove(KEY);

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  lockReason: null,
  contact: null,
  deviceId: null,
  accessToken: null,
  refreshToken: null,
  firstName: null,
  biometrics: false,
  async hydrate() {
    const raw = await secureStorage.get(KEY);
    if (!raw) return set({ status: 'signedOut' });
    try {
      const saved = JSON.parse(raw) as Saved;
      set({ ...saved, accessToken: null, status: 'locked', lockReason: 'reopen' });
    } catch {
      set({ status: 'signedOut' });
    }
  },
  async signIn({ tokens, contact, deviceId }) {
    set({
      status: 'signedIn',
      lockReason: null,
      contact,
      deviceId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
    await persist(get());
  },
  async setTokens(tokens) {
    set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
    await persist(get());
  },
  async setFirstName(firstName) {
    set({ firstName });
    await persist(get());
  },
  async setBiometrics(biometrics) {
    set({ biometrics });
    await persist(get());
  },
  async lock(reason = 'reopen') {
    set({ status: 'locked', accessToken: null, lockReason: reason });
    await persist(get());
  },
  async signOut() {
    set({
      status: 'signedOut',
      contact: null,
      deviceId: null,
      accessToken: null,
      refreshToken: null,
      firstName: null,
      biometrics: false,
    });
    await secureStorage.remove(KEY);
    await useProfilePhoto.getState().setUri(null);
  },
}));
