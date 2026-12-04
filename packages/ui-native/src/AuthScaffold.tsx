import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '@trustlayer/tokens';
import { Header } from './Header';
import { StepProgress } from './StepProgress';
import { Text } from './Text';
import { useTheme } from './theme';

export type AuthScaffoldProps = {
  onBack?: () => void;
  headerTitle?: string;
  headerRight?: ReactNode;
  step?: { step: number; of: number; label?: string };
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  /** Buttons pinned to the bottom. */
  footer?: ReactNode;
  /** Content that should not scroll, e.g. a PIN keypad. */
  bottom?: ReactNode;
  centered?: boolean;
};

/**
 * Frame for sign-up, sign-in and verification screens: mint wash at the top,
 * back button, optional step bar, title, content, and actions at the bottom.
 */
export function AuthScaffold({
  onBack,
  headerTitle,
  headerRight,
  step,
  title,
  subtitle,
  children,
  footer,
  bottom,
  centered,
}: AuthScaffoldProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wash =
    t.scheme === 'dark'
      ? [palette.teal[900], t.color.backgroundPrimary]
      : [palette.teal[100], t.color.backgroundPrimary];
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.color.backgroundPrimary }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient
        colors={wash as [string, string]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.3, y: 0.45 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }}
        pointerEvents="none"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 8,
          paddingHorizontal: 24,
          paddingBottom: 16,
          gap: 20,
          justifyContent: centered ? 'center' : 'flex-start',
        }}
      >
        {(onBack || headerTitle || headerRight) && (
          <Header onBack={onBack} title={headerTitle} right={headerRight} />
        )}
        {step && <StepProgress {...step} />}
        {(title || subtitle) && (
          <View style={{ gap: 8, alignItems: centered ? 'center' : 'flex-start' }}>
            {title && (
              <Text variant="heading2" style={{ textAlign: centered ? 'center' : 'left' }}>
                {title}
              </Text>
            )}
            {subtitle && (
              <Text color="textSecondary" style={{ textAlign: centered ? 'center' : 'left' }}>
                {subtitle}
              </Text>
            )}
          </View>
        )}
        {children}
      </ScrollView>
      {bottom}
      {footer && (
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 12,
            paddingBottom: insets.bottom + 16,
            gap: 10,
          }}
        >
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
