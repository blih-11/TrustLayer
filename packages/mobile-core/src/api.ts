import { createApiClient } from '@trustlayer/api-client';
import { apiUrl } from './config';

// Session storage arrives in M1 (expo-secure-store); until then nothing is signed in.
let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const api = createApiClient({ baseUrl: apiUrl, getAccessToken: () => accessToken });
