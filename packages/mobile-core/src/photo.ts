import { create } from 'zustand';
import { secureStorage } from './storage';

const KEY = 'trustlayer.photo.v1';

type PhotoState = {
  /** Local URI of the profile photo the user picked (C12-a, C12-b). */
  uri: string | null;
  hydrate: () => Promise<void>;
  setUri: (uri: string | null) => Promise<void>;
};

/**
 * The profile photo. Kept on this device for now; PROPOSED: PUT /me/photo (multipart) so it
 * follows the account to other devices and shows to lenders the user shares with.
 */
export const useProfilePhoto = create<PhotoState>((set) => ({
  uri: null,
  hydrate: async () => set({ uri: await secureStorage.get(KEY) }),
  setUri: async (uri) => {
    set({ uri });
    if (uri) await secureStorage.set(KEY, uri);
    else await secureStorage.remove(KEY);
  },
}));
