import { View, type ViewProps } from 'react-native';
import { shadows } from '@trustlayer/tokens';
import { shadowStyle, useTheme } from './theme';

export function Card({ style, ...rest }: ViewProps) {
  const t = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: t.color.surfacePrimary,
          borderColor: t.color.borderSubtle,
          borderWidth: 1,
          borderRadius: t.radius.card,
          padding: 18,
        },
        shadowStyle(shadows.mobileCard),
        style,
      ]}
    />
  );
}
