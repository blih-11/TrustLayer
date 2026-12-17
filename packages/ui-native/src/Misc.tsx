import type { ComponentType } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { Text } from './Text';
import { useTone, type Tone } from './Banner';
import { useTheme } from './theme';

type IconType = ComponentType<{ color: string; size: number }>;

/** Round icon badge used at the top of result and state screens. */
export function IconBadge({
  Icon,
  tone = 'success',
  size = 64,
}: {
  Icon: IconType;
  tone?: Tone;
  size?: number;
}) {
  const c = useTone(tone);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={c.fg} size={size * 0.45} />
    </View>
  );
}

export function IconCircle({ Icon, size = 40 }: { Icon: IconType; size?: number }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.color.brandAccentSubtle,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={t.color.brandAccent} size={size * 0.45} />
    </View>
  );
}

/** Profile picture, or the person's initials when there is no photo. */
export function Avatar({
  name,
  size = 44,
  source,
}: {
  name: string;
  size?: number;
  source?: ImageSourcePropType | null;
}) {
  const t = useTheme();
  if (source)
    return (
      <Image
        source={source}
        accessibilityLabel={`Photo of ${name}`}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: t.color.surfacePrimary,
          backgroundColor: t.color.brandAccentSubtle,
        }}
      />
    );
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.color.brandAccentSubtle,
        borderWidth: 1,
        borderColor: t.color.brandAccent + '40',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="heading4" color="brandAccent" style={{ fontSize: size * 0.34 }}>
        {initials || '•'}
      </Text>
    </View>
  );
}

export function Bullet({ children, tone = 'success' }: { children: string; tone?: Tone }) {
  const c = useTone(tone);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 6, backgroundColor: c.fg }} />
      <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}
