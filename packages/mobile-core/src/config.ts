import Constants from 'expo-constants';
import { spaceSchema, type Space } from '@trustlayer/types';

/** Which space this store build opens first (set by APP_VARIANT in app.config.ts). */
export const initialSpace: Space = (() => {
  const parsed = spaceSchema.safeParse(Constants.expoConfig?.extra?.initialSpace);
  return parsed.success ? parsed.data : 'credit';
})();

export const apiUrl: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

/**
 * Use the in-app mock API until the backend has every endpoint the screens need.
 * Set EXPO_PUBLIC_USE_MOCKS=false to talk to a real API at EXPO_PUBLIC_API_URL.
 */
export const useMocks: boolean = process.env.EXPO_PUBLIC_USE_MOCKS !== 'false';
