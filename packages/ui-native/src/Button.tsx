import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { palette } from '@trustlayer/tokens';
import { Text } from './Text';
import { useTheme } from './theme';

/** light and lightOutline sit on the teal hero cards. */
export type ButtonVariant =
  'cta' | 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'light' | 'lightOutline';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  /** cta: the bright pill with an arrow used for the main step action in the designs. */
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
};

export function Button({
  label,
  variant = 'cta',
  loading,
  disabled,
  fullWidth = true,
  style,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const look = {
    cta: { bg: palette.teal[400], fg: palette.navy[800], border: 'transparent' },
    primary: { bg: t.color.brandAccent, fg: t.color.textOnAccent, border: 'transparent' },
    secondary: { bg: t.color.brandAccentSubtle, fg: t.color.brandAccent, border: 'transparent' },
    outline: { bg: t.color.surfacePrimary, fg: t.color.textPrimary, border: t.color.borderDefault },
    ghost: { bg: 'transparent', fg: t.color.brandAccent, border: 'transparent' },
    danger: { bg: t.color.statusDanger, fg: '#ffffff', border: 'transparent' },
    light: { bg: '#ffffff', fg: palette.teal[700], border: 'transparent' },
    lightOutline: { bg: 'transparent', fg: '#ffffff', border: 'rgba(255,255,255,0.6)' },
  }[variant];
  const isDisabled = disabled || loading;
  const disabledCta = variant === 'cta' && isDisabled && !loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      {...rest}
      disabled={isDisabled}
      style={(state) => [
        {
          minHeight: variant === 'ghost' ? 40 : 50,
          paddingHorizontal: variant === 'cta' ? 6 : 20,
          paddingLeft: variant === 'cta' ? 20 : 20,
          borderRadius: t.radius.full,
          backgroundColor: disabledCta ? t.color.surfaceDisabled : look.bg,
          borderWidth: variant === 'outline' || variant === 'lightOutline' ? 1 : 0,
          borderColor: look.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: variant === 'cta' ? 'space-between' : 'center',
          alignSelf: fullWidth ? 'stretch' : 'auto',
          opacity: isDisabled && !disabledCta ? 0.55 : state.pressed ? 0.88 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <ActivityIndicator color={look.fg} />
        </View>
      ) : (
        <>
          <Text
            variant="heading4"
            style={{ color: disabledCta ? t.color.textDisabled : look.fg, fontSize: 15 }}
          >
            {label}
          </Text>
          {variant === 'cta' && (
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: disabledCta ? 'transparent' : palette.navy[800],
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {!disabledCta && <ChevronRight color="#ffffff" size={18} />}
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}
