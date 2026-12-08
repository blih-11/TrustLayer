import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
};

export function Button({
  label,
  variant = 'primary',
  loading,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const bg =
    variant === 'primary'
      ? t.color.brandAccent
      : variant === 'secondary'
        ? t.color.brandAccentSubtle
        : 'transparent';
  const fg = variant === 'primary' ? 'textOnAccent' : 'brandAccent';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      {...rest}
      style={(state) => [
        {
          minHeight: 48,
          paddingHorizontal: 20,
          borderRadius: t.radius.full,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.5 : state.pressed ? 0.85 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={t.color[fg]} />
      ) : (
        <Text variant="heading4" color={fg}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
