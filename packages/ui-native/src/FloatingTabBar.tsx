import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shadows } from '@trustlayer/tokens';
import { Text } from './Text';
import { shadowStyle, useTheme } from './theme';

export type TabItem = {
  name: string;
  label: string;
  Icon: ComponentType<{ color: string; size: number }>;
};

type Props = {
  tabs: TabItem[];
  activeName: string;
  onPress: (name: string) => void;
};

/** Floating 4-tab bar from the design: icon and label on every tab, active tab in a teal pill. */
export function FloatingTabBar({ tabs, activeName, onPress }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12) }}
    >
      <View
        style={[
          {
            flexDirection: 'row',
            padding: 6,
            borderRadius: t.radius.full,
            backgroundColor: t.scheme === 'dark' ? 'rgba(16,28,53,0.92)' : 'rgba(255,255,255,0.92)',
            borderWidth: 1,
            borderColor: t.color.borderSubtle,
          },
          shadowStyle(shadows.dropdown),
        ]}
      >
        {tabs.map(({ name, label, Icon }) => {
          const active = name === activeName;
          const fg = active ? t.color.textOnAccent : t.color.textMuted;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              onPress={() => onPress(name)}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 8,
                gap: 2,
                borderRadius: t.radius.full,
                backgroundColor: active ? t.color.brandAccent : 'transparent',
              }}
            >
              <Icon color={fg} size={22} />
              <Text variant="caption" style={{ color: fg, letterSpacing: 0 }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
