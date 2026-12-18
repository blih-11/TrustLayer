import { View, type ViewProps } from 'react-native';
import { shadows } from '@trustlayer/tokens';
import { shadowStyle, useTheme } from './theme';
import { useLook } from './Look';

export function Card({ style, ...rest }: ViewProps) {
  const t = useTheme();
  const flat = useLook() === 'form';
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: t.color.surfacePrimary,
          borderColor: flat ? t.color.borderDefault : t.color.borderSubtle,
          borderWidth: 1,
          borderRadius: flat ? 20 : t.radius.card,
          padding: 18,
        },
        // Sign-up steps use a 1 px border and no shadow (Figma I3, I4).
        flat ? null : shadowStyle(shadows.mobileCard),
        style,
      ]}
    />
  );
}
