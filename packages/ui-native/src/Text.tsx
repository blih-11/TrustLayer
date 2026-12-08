import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { textStyles, type ColorRole, type TextStyleName } from '@trustlayer/tokens';
import { useTheme } from './theme';
import { fontFor } from './fonts';

export type TextProps = RNTextProps & {
  variant?: TextStyleName;
  color?: ColorRole;
  weight?: '400' | '500' | '600' | '700';
  uppercase?: boolean;
};

export function Text({
  variant = 'body',
  color = 'textPrimary',
  weight,
  uppercase,
  style,
  ...rest
}: TextProps) {
  const t = useTheme();
  const s = textStyles[variant];
  return (
    <RNText
      {...rest}
      style={[
        {
          fontFamily: fontFor(s.fontFamily, weight ?? s.fontWeight),
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          color: t.color[color],
          textTransform: uppercase ? 'uppercase' : 'none',
        },
        style,
      ]}
    />
  );
}
