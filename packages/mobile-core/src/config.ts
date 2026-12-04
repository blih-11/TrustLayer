import Constants from 'expo-constants';
import { spaceSchema, type Space } from '@trustlayer/types';

/** Which space this store build opens first (set by APP_VARIANT in app.config.ts). */
export const initialSpace: Space = (() => {
  const parsed = spaceSchema.safeParse(Constants.expoConfig?.extra?.initialSpace);
  return parsed.success ? parsed.data : 'credit';
})();

export const apiUrl: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
