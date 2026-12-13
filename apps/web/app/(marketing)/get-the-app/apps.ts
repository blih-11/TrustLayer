/** The two TrustLayer mobile apps and where to download them. */
export type AppId = 'health' | 'credit';

const env = (v: string | undefined) => (v && v.trim() ? v.trim() : '');

export const APPS: Record<
  AppId,
  { name: string; scheme: string; ios: string; android: string; storeName: string }
> = {
  health: {
    name: 'TrustLayer Healthcare',
    scheme: 'trustlayer-health',
    storeName: 'TrustLayer Healthcare',
    ios: env(process.env.NEXT_PUBLIC_HEALTH_APP_STORE_URL),
    android: env(process.env.NEXT_PUBLIC_HEALTH_PLAY_STORE_URL),
  },
  credit: {
    name: 'TrustLayer Credit',
    scheme: 'trustlayer-credit',
    storeName: 'TrustLayer Credit',
    ios: env(process.env.NEXT_PUBLIC_CREDIT_APP_STORE_URL),
    android: env(process.env.NEXT_PUBLIC_CREDIT_PLAY_STORE_URL),
  },
};

/** Store links. Until the real listing URLs are set, fall back to a store search for the app name. */
export function storeLinks(id: AppId) {
  const a = APPS[id];
  const q = encodeURIComponent(a.storeName);
  return {
    ios: a.ios || `https://apps.apple.com/search?term=${q}`,
    android: a.android || `https://play.google.com/store/search?q=${q}&c=apps`,
  };
}

export const toAppId = (v: unknown): AppId => (v === 'credit' ? 'credit' : 'health');
