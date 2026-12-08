import { Pressable, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';

/** Two or three options in a pill track, e.g. Phone | Email or 1M | 3M | 6M. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: 4,
        borderRadius: 12,
        backgroundColor: t.color.backgroundSecondary,
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: 9,
              alignItems: 'center',
              backgroundColor: active ? t.color.surfacePrimary : 'transparent',
            }}
          >
            <Text variant="small" weight="600" color={active ? 'textPrimary' : 'textMuted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
