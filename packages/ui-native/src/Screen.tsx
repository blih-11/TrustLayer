import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';
import { useTabBarSpace } from './TabBarSpace';

/** Scrolling page with safe-area padding and room for the floating tab bar. */
export function Screen({
  children,
  withTabBar = true,
}: {
  children: ReactNode;
  withTabBar?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const bar = useTabBarSpace();
  return (
    <View style={{ flex: 1, backgroundColor: t.color.backgroundPrimary }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 24,
          paddingBottom: withTabBar ? Math.max(bar + 24, insets.bottom + 120) : insets.bottom + 24,
          gap: 18,
        }}
      >
        {children}
      </ScrollView>
    </View>
  );
}
