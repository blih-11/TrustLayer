import { useColorScheme } from 'react-native';
import { colors, radius, shadows, space, type ColorScheme, type Shadow } from '@trustlayer/tokens';

export type Theme = {
  scheme: 'light' | 'dark';
  color: ColorScheme;
  space: typeof space;
  radius: typeof radius;
};

/** Current theme from the device setting. Both spaces share it. */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, color: colors[scheme], space, radius };
}

/** React Native shadow props (iOS shadow* + Android elevation) from a token. */
export function shadowStyle(s: Shadow) {
  return {
    shadowColor: s.color,
    shadowOpacity: s.opacity,
    shadowRadius: s.blur / 2,
    shadowOffset: { width: s.x, height: s.y },
    elevation: Math.max(1, Math.round(s.blur / 4)),
  };
}

export { shadows };
