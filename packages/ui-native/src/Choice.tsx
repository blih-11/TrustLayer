import type { ComponentType, ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';

type IconType = ComponentType<{ color: string; size: number }>;

/** Large selectable card with an icon, title, detail and a radio (I3b profile choice). */
export function ChoiceCard({
  Icon,
  title,
  detail,
  selected,
  onPress,
}: {
  Icon: IconType;
  title: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: 20,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? t.color.brandAccent : t.color.borderSubtle,
        backgroundColor: selected ? t.color.brandAccentSubtle : t.color.surfacePrimary,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: selected ? t.color.surfacePrimary : t.color.brandAccentSubtle,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon color={t.color.brandAccent} size={20} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyLarge" weight="600">
          {title}
        </Text>
        <Text variant="small" color="textSecondary">
          {detail}
        </Text>
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: selected ? 6 : 1.5,
          borderColor: selected ? t.color.brandAccent : t.color.borderDefault,
          backgroundColor: t.color.surfacePrimary,
        }}
      />
    </Pressable>
  );
}

/** Compact two-up option chip (answers in T2, record kinds in D2). */
export function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 46,
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? t.color.brandAccent : t.color.borderSubtle,
        backgroundColor: selected ? t.color.brandAccentSubtle : t.color.surfacePrimary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="small"
        weight={selected ? '600' : '500'}
        color={selected ? 'brandAccent' : 'textPrimary'}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Lays chips out two per row. */
export function ChipGrid({ children }: { children: ReactNode[] }) {
  const rows: ReactNode[][] = [];
  children.forEach((c, i) => (i % 2 ? rows[rows.length - 1]!.push(c) : rows.push([c])));
  return (
    <View style={{ gap: 8 }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          {r}
        </View>
      ))}
    </View>
  );
}

/** Personal | Business switch used on Home, Result and record forms. */
export function ProfileSwitch<T extends string>({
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
        gap: 4,
        padding: 4,
        borderRadius: 14,
        backgroundColor: t.scheme === 'dark' ? t.color.surfaceSecondary : '#E9EEF2',
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 10,
              alignItems: 'center',
              backgroundColor: on ? t.color.surfacePrimary : 'transparent',
              shadowColor: '#000',
              shadowOpacity: on ? 0.06 : 0,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
            }}
          >
            <Text
              variant="small"
              weight={on ? '600' : '500'}
              color={on ? 'textPrimary' : 'textMuted'}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
