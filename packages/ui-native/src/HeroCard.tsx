import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients, radius, shadows } from '@trustlayer/tokens';
import { shadowStyle } from './theme';

/** The gradient hero card at the top of both home screens. */
export function HeroCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const g = gradients.hero;
  // Content spacing goes on the inner card, where the children are; the rest stays on the outer view.
  const { gap, rowGap, padding, alignItems, ...outer } = StyleSheet.flatten(style) ?? {};
  return (
    <View style={[{ borderRadius: radius.hero }, shadowStyle(shadows.hero), outer]}>
      <LinearGradient
        colors={[...g.colors] as [string, string, ...string[]]}
        locations={[...g.locations] as [number, number, ...number[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: radius.hero,
          padding: padding ?? 24,
          gap: gap ?? rowGap ?? 0,
          alignItems,
          overflow: 'hidden',
        }}
      >
        {children}
      </LinearGradient>
    </View>
  );
}
