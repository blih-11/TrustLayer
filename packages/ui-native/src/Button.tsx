import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { palette } from '@trustlayer/tokens';
import { Text } from './Text';
import { useTheme } from './theme';
import { useLook } from './Look';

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
  variant: variantProp = 'cta',
  loading,
  disabled,
  fullWidth = true,
  style,
  ...rest
}: ButtonProps) {
  let variant = variantProp;
  const t = useTheme();
  const screenLook = useLook();
  // Auth screens: the main action is the glowing teal gradient button (Figma SI1, U9).
  const glow = screenLook === 'auth' && (variant === 'cta' || variant === 'primary');
  // Sign-up steps: the main action is the solid teal button, no arrow (Figma I1-I5).
  if (screenLook === 'form' && variant === 'cta') variant = 'primary';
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
  const disabledCta = (variant === 'cta' || glow) && isDisabled && !loading;
  // Figma: 48 px tall, 8 px corners in the app; 54 px and 16 px on auth; cta stays a pill.
  const pill = variant === 'cta' && !glow;
  const height = variant === 'ghost' ? 40 : glow ? 54 : pill ? 50 : 48;
  const radius = pill ? t.radius.full : glow ? 16 : 8;
  const fg = glow ? '#060C1A' : look.fg;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      {...rest}
      disabled={isDisabled}
      style={(state) => [
        {
          minHeight: height,
          paddingHorizontal: pill ? 6 : 20,
          paddingLeft: 20,
          borderRadius: radius,
          overflow: glow ? 'visible' : undefined,
          backgroundColor: disabledCta ? t.color.surfaceDisabled : glow ? '#2FC9B7' : look.bg,
          borderWidth: variant === 'outline' || variant === 'lightOutline' ? 1 : 0,
          borderColor: look.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: pill ? 'space-between' : 'center',
          alignSelf: fullWidth ? 'stretch' : 'auto',
          opacity: isDisabled && !disabledCta ? 0.55 : state.pressed ? 0.88 : 1,
        },
        glow && !disabledCta
          ? {
              shadowColor: '#13B8A6',
              shadowOpacity: 0.35,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }
          : null,
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {glow && !disabledCta && (
        <LinearGradient
          colors={['#2FC9B7', '#13B8A6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: radius,
          }}
          pointerEvents="none"
        />
      )}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <ActivityIndicator color={fg} />
        </View>
      ) : (
        <>
          <Text
            variant="heading4"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={{
              color: disabledCta ? t.color.textDisabled : fg,
              fontSize: glow ? 16 : screenLook === 'form' ? 14 : 15,
              flexShrink: 1,
            }}
          >
            {label}
          </Text>
          {pill && (
            // Circle drawn with SVG: some Android devices render a rounded View as a square.
            <View
              style={{
                width: 38,
                height: 38,
                marginLeft: 12,
                flexShrink: 0,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {!disabledCta && (
                <>
                  <Svg width={38} height={38} style={{ position: 'absolute' }}>
                    <Circle cx={19} cy={19} r={19} fill={palette.navy[800]} />
                  </Svg>
                  <View style={{ position: 'absolute' }}>
                    <ChevronRight color="#ffffff" size={18} />
                  </View>
                </>
              )}
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}
