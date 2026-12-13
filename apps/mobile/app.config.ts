import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One codebase, two store apps. APP_VARIANT picks which one is built:
 *   credit → TrustLayer Credit, opens the Credit space first
 *   health → TrustLayer Healthcare, opens the Healthcare space first
 * Both contain both spaces; only the name, icon, identifiers and first space differ.
 */
type Variant = 'credit' | 'health';
const variant: Variant = process.env.APP_VARIANT === 'health' ? 'health' : 'credit';

const byVariant = {
  credit: {
    name: 'TrustLayer Credit',
    slug: 'trustlayer-credit',
    id: 'africa.trustlayer.credit',
    scheme: 'trustlayer-credit',
  },
  health: {
    name: 'TrustLayer Healthcare',
    slug: 'trustlayer-health',
    id: 'africa.trustlayer.health',
    scheme: 'trustlayer-health',
  },
}[variant];

const projectId =
  variant === 'health' ? process.env.EAS_PROJECT_ID_HEALTH : process.env.EAS_PROJECT_ID_CREDIT;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: byVariant.name,
  slug: byVariant.slug,
  scheme: byVariant.scheme,
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: byVariant.id,
    supportsTablet: false,
  },
  android: {
    package: byVariant.id,
    adaptiveIcon: {
      backgroundColor: '#101c35',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  web: { favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-font',
    [
      'expo-splash-screen',
      { backgroundColor: '#101c35', image: './assets/splash-icon.png', imageWidth: 84 },
    ],
  ],
  experiments: { typedRoutes: true },
  // Expo account and EAS project for this variant. Set as GitHub repository variables
  // (EXPO_OWNER, EAS_PROJECT_ID_CREDIT, EAS_PROJECT_ID_HEALTH) once the projects exist on expo.dev.
  ...(process.env.EXPO_OWNER ? { owner: process.env.EXPO_OWNER } : {}),
  extra: {
    initialSpace: variant,
    ...(projectId ? { eas: { projectId } } : {}),
  },
});
