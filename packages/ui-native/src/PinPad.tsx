import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Text } from './Text';
import { useTheme } from './theme';
import { fontFor } from './fonts';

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
      style={{ flexDirection: 'row', gap: 16, justifyContent: 'center' }}
      accessibilityLabel={`${count} of ${length} digits entered`}
    >
      {Array.from({ length }, (_, i) => {
        const filled = i < count;
        const c = error ? t.color.statusDanger : t.color.brandAccent;
        return (
          <View
            key={i}
            style={{
              width: 16,
              height: 16,
              borderRadius: 8,
              borderWidth: 2,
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
  const key = (label: string, content: ReactNode, onPress: () => void, soft = false) => (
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
        maxWidth: 86,
        height: 56,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: soft
          ? t.color.backgroundSecondary
          : pressed
            ? t.color.backgroundSecondary
            : t.color.surfacePrimary,
        borderWidth: soft ? 0 : 1,
        borderColor: t.color.borderSubtle,
        opacity: disabled ? 0.5 : 1,
        // Figma U7: keys lift off the page with a soft shadow.
        ...(soft
          ? null
          : {
              shadowColor: '#0F1C36',
              shadowOpacity: 0.07,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
              elevation: 2,
            }),
      })}
    >
      {content}
    </Pressable>
  );
  const digit = (d: string) =>
    key(
      d,
      <Text weight="500" style={{ fontFamily: fontFor('IBM Plex Mono', '500'), fontSize: 20 }}>
        {d}
      </Text>,
      () => onDigit(d),
    );
  return (
    <View style={{ gap: 10, paddingHorizontal: 24, alignItems: 'center' }}>
      {[
        ['1', '2', '3'],
        ['4', '5', '6'],
        ['7', '8', '9'],
      ].map((row) => (
        <View
          key={row.join()}
          style={{ flexDirection: 'row', gap: 16, alignSelf: 'stretch', justifyContent: 'center' }}
        >
          {row.map(digit)}
        </View>
      ))}
      <View
        style={{ flexDirection: 'row', gap: 16, alignSelf: 'stretch', justifyContent: 'center' }}
      >
        <View
          style={{
            flex: 1,
            maxWidth: 86,
            height: 56,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {leftKey}
        </View>
        {digit('0')}
        {key('Delete', <Delete color={t.color.textPrimary} size={22} />, onDelete, true)}
      </View>
    </View>
  );
}
