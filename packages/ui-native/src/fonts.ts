import type { fontWeight } from '@trustlayer/tokens';

type Weight = (typeof fontWeight)[keyof typeof fontWeight];

/** Names of the fonts the app loads with expo-font (see apps/mobile/src/app/_layout.tsx). */
const sans: Record<Weight, string> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
};
const mono: Record<Weight, string> = {
  '400': 'IBMPlexMono_400Regular',
  '500': 'IBMPlexMono_500Medium',
  '600': 'IBMPlexMono_500Medium',
  '700': 'IBMPlexMono_500Medium',
};

export function fontFor(family: string, weight: Weight): string {
  return family === 'IBM Plex Mono' ? mono[weight] : sans[weight];
}
