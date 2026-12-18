import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '@trustlayer/tokens';
import { Header } from './Header';
import { StepProgress } from './StepProgress';
import { Text } from './Text';
import { useTheme } from './theme';
import { LookContext } from './Look';

const glowImage = require('./glow.png');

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
  /**
   * auth (default): sign-in, PIN and recovery look, Figma C-A2.
   * form: the create-your-profile steps, Figma C-B (white page, step count in the header).
   */
  look?: 'auth' | 'form';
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
  look = 'auth',
}: AuthScaffoldProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const dark = t.scheme === 'dark';
  const form = look === 'form';
  // Figma C-A2: mint at the top fading to the page colour by 42% of the height.
  const wash = dark
    ? [palette.teal[900], t.color.backgroundPrimary, t.color.backgroundPrimary]
    : ['#E4F4F1', '#F5F8FA', '#F5F8FA'];
  const page = form
    ? dark
      ? t.color.backgroundPrimary
      : '#FFFFFF'
    : dark
      ? t.color.backgroundPrimary
      : '#F5F8FA';
  return (
    <LookContext.Provider value={look}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: page }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {!form && (
          <>
            <LinearGradient
              colors={wash as [string, string, string]}
              locations={[0, 0.42, 1]}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              pointerEvents="none"
            />
            {/* Soft teal glow in the top-right corner (Figma: 300 px ellipse, 30%, blur 70). */}
            <Image
              source={glowImage}
              style={{
                position: 'absolute',
                top: -200,
                right: -150,
                width: 440,
                height: 440,
                opacity: dark ? 0.5 : 1,
              }}
              pointerEvents="none"
            />
          </>
        )}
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
          {(onBack || headerTitle || headerRight || (form && step)) && (
            <Header
              onBack={onBack}
              title={headerTitle}
              right={
                form && step ? (
                  <Text variant="small" weight="500" color="textMuted">
                    {`Step ${step.step} of ${step.of}`}
                  </Text>
                ) : (
                  headerRight
                )
              }
            />
          )}
          {step && <StepProgress {...step} barsOnly={form} />}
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
              // Auth screens: actions sit on a white panel (Figma SI1, U9).
              backgroundColor: form ? undefined : t.color.surfacePrimary,
              borderTopWidth: form ? 0 : 1,
              borderTopColor: t.color.borderSubtle,
            }}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </LookContext.Provider>
  );
}
