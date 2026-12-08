import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Text } from './Text';
import { useTheme } from './theme';

/** Six dots showing how many PIN digits are entered. Red when wrong. */
export function PinDots({
  count,
  length = 6,
  error,
}: {
  count: number;
  length?: number;
  error?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', gap: 14, justifyContent: 'center' }}
      accessibilityLabel={`${count} of ${length} digits entered`}
    >
      {Array.from({ length }, (_, i) => {
        const filled = i < count;
        const c = error ? t.color.statusDanger : t.color.brandAccent;
        return (
          <View
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              borderWidth: 1.5,
              borderColor: filled || error ? c : t.color.borderDefault,
              backgroundColor: filled || error ? c : 'transparent',
            }}
          />
        );
      })}
    </View>
  );
}

/** Numeric keypad: 1–9, an optional left key (e.g. biometrics), 0 and delete. */
export function Keypad({
  onDigit,
  onDelete,
  leftKey,
  disabled,
}: {
  onDigit: (d: string) => void;
  onDelete: () => void;
  leftKey?: ReactNode;
  disabled?: boolean;
}) {
  const t = useTheme();
  const key = (label: string, content: ReactNode, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => ({
        flex: 1,
        height: 56,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? t.color.backgroundSecondary : t.color.surfacePrimary,
        borderWidth: 1,
        borderColor: t.color.borderSubtle,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      {content}
    </Pressable>
  );
  const digit = (d: string) => key(d, <Text variant="heading3">{d}</Text>, () => onDigit(d));
  return (
    <View style={{ gap: 10, paddingHorizontal: 24 }}>
      {[
        ['1', '2', '3'],
        ['4', '5', '6'],
        ['7', '8', '9'],
      ].map((row) => (
        <View key={row.join()} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map(digit)}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}>
          {leftKey}
        </View>
        {digit('0')}
        {key('Delete', <Delete color={t.color.textPrimary} size={22} />, onDelete)}
      </View>
    </View>
  );
}
