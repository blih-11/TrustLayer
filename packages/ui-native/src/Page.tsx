import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from './Header';
import { Text } from './Text';
import { useTheme } from './theme';

/** Round icon button used in page headers (bell, plus, share, close). */
export function IconButton({
  Icon,
  label,
  onPress,
  dot,
}: {
  Icon: React.ComponentType<{ color: string; size: number }>;
  label: string;
  onPress?: () => void;
  dot?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: t.color.surfacePrimary,
        borderWidth: 1,
        borderColor: t.color.borderSubtle,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={t.color.textPrimary} size={18} />
      {dot && (
        <View
          style={{
            position: 'absolute',
            top: 8,
            right: 9,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: t.color.statusDanger,
            borderWidth: 1.5,
            borderColor: t.color.surfacePrimary,
          }}
        />
      )}
    </Pressable>
  );
}

/** Title block for a tab root: big title, subtitle, actions on the right. */
export function TabHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant="heading2">{title}</Text>
        {subtitle && (
          <Text variant="small" color="textMuted">
            {subtitle}
          </Text>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>{actions}</View>
    </View>
  );
}

/** Pushed screen: back button, centred title, scrolling content, actions pinned at the bottom. */
export function DetailScreen({
  title,
  onBack,
  right,
  children,
  footer,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.color.backgroundPrimary }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 24, paddingBottom: 8 }}>
        <Header onBack={onBack} title={title} right={right} />
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, paddingTop: 8, gap: 16 }}
      >
        {children}
      </ScrollView>
      {footer && (
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 12,
            paddingBottom: insets.bottom + 16,
            gap: 10,
            borderTopWidth: 1,
            borderTopColor: t.color.borderSubtle,
            backgroundColor: t.color.backgroundPrimary,
          }}
        >
          {footer}
        </View>
      )}
    </View>
  );
}

export function SectionTitle({
  children,
  action,
  onAction,
}: {
  children: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 4,
      }}
    >
      <Text variant="heading4">{children}</Text>
      {action && (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text variant="small" weight="600" color="brandAccent">
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
