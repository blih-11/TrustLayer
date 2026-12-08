import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from './Card';
import { IconBadge, IconCircle } from './Misc';
import { Text } from './Text';
import { useTone, type Tone } from './Banner';
import { useTheme } from './theme';

type IconType = ComponentType<{ color: string; size: number }>;

/** Centred empty state: icon, title, body (C1-a, C3-b, C4-a, C9-a …). */
export function EmptyState({
  Icon,
  title,
  body,
  children,
}: {
  Icon: IconType;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
      <IconCircle Icon={Icon} size={72} />
      <Text variant="heading3" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text color="textSecondary" style={{ textAlign: 'center', maxWidth: 320 }}>
        {body}
      </Text>
      {children}
    </View>
  );
}

/** Full outcome screen body: badge, title, body (connected, failed, analysis ready …). */
export function Outcome({
  Icon,
  tone = 'success',
  title,
  body,
}: {
  Icon: IconType;
  tone?: Tone;
  title: string;
  body: string;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingTop: 32, paddingBottom: 8 }}>
      <IconBadge Icon={Icon} tone={tone} size={72} />
      <Text variant="heading2" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text color="textSecondary" style={{ textAlign: 'center' }}>
        {body}
      </Text>
    </View>
  );
}

/** Pulsing grey block for loading states. */
export function Skeleton({
  height = 16,
  width = '100%',
  radius = 8,
}: {
  height?: number;
  width?: number | `${number}%`;
  radius?: number;
}) {
  const t = useTheme();
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={{
        height,
        width,
        borderRadius: radius,
        backgroundColor: t.color.borderSubtle,
        opacity,
      }}
    />
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <View style={{ gap: 12 }} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Card key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Skeleton height={40} width={40} radius={20} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="60%" />
            <Skeleton width="40%" height={10} />
          </View>
          <Skeleton width={56} height={22} radius={11} />
        </Card>
      ))}
    </View>
  );
}

/** Spinner ring with a title, for "connecting / reading / analysing" steps. */
export function Working({ title, body }: { title: string; body: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingTop: 32 }}>
      <ActivityIndicator size="large" color={t.color.brandAccent} />
      <Text variant="heading2" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text color="textSecondary" style={{ textAlign: 'center' }}>
        {body}
      </Text>
    </View>
  );
}

/** A row in a step checklist: label + Done / In progress / Waiting pill. */
export function StepStatus({
  label,
  state,
}: {
  label: string;
  state: 'done' | 'active' | 'waiting';
}) {
  const tone = useTone(state === 'done' ? 'success' : state === 'active' ? 'info' : 'neutral');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 8 }}>
      <Text weight="600" style={{ flex: 1 }}>
        {label}
      </Text>
      <View
        style={{
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: 999,
          backgroundColor: tone.bg,
        }}
      >
        <Text variant="caption" weight="600" style={{ color: tone.fg, letterSpacing: 0 }}>
          {state === 'done' ? 'Done' : state === 'active' ? 'In progress' : 'Waiting'}
        </Text>
      </View>
    </View>
  );
}

/** One choice in a radio list (U2-a, U3-a, C5-c …). */
export function RadioOption({
  title,
  detail,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 13 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 2,
          borderColor: selected ? t.color.brandAccent : t.color.borderDefault,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected && (
          <View
            style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: t.color.brandAccent }}
          />
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="600">{title}</Text>
        {detail && (
          <Text variant="small" color="textMuted">
            {detail}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** Bottom confirmation sheet (C3-h disconnect, C19 sign out …). */
export function ConfirmSheet({
  visible,
  Icon,
  tone = 'danger',
  title,
  body,
  children,
  onClose,
}: {
  visible: boolean;
  Icon: IconType;
  tone?: Tone;
  title: string;
  body: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(6,12,26,0.45)' }}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View
        style={{
          backgroundColor: t.color.surfacePrimary,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 24,
          paddingBottom: insets.bottom + 24,
          gap: 12,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: t.color.borderDefault,
            marginBottom: 8,
          }}
        />
        <IconBadge Icon={Icon} tone={tone} size={56} />
        <Text variant="heading3" style={{ textAlign: 'center' }}>
          {title}
        </Text>
        <Text color="textSecondary" style={{ textAlign: 'center' }}>
          {body}
        </Text>
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>{children}</View>
      </View>
    </Modal>
  );
}
