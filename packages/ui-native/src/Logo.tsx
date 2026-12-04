import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { palette } from '@trustlayer/tokens';
import { Text } from './Text';
import { useTheme } from './theme';

/** The Layered Trust mark: three stacked bars, the last in teal. */
export function LogoMark({ size = 28, inverse }: { size?: number; inverse?: boolean }) {
  const t = useTheme();
  const ink = inverse ? '#ffffff' : t.scheme === 'dark' ? '#ffffff' : palette.navy[800];
  return (
    <Svg width={size} height={size} viewBox="0 0 84 84" accessibilityElementsHidden>
      <Rect x={0} y={0} width={84} height={18} rx={5} fill={ink} />
      <Rect x={10.5} y={33} width={63} height={18} rx={5} fill={ink} />
      <Rect x={21} y={66} width={42} height={18} rx={5} fill={palette.teal[400]} />
    </Svg>
  );
}

/** Mark + "Trustlayer" wordmark, as in the screen headers. */
export function Logo({ size = 22, inverse }: { size?: number; inverse?: boolean }) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      accessibilityRole="image"
      accessibilityLabel="Trustlayer"
    >
      <LogoMark size={size} inverse={inverse} />
      <Text
        variant="heading3"
        style={{ fontSize: size * 0.95, color: inverse ? '#ffffff' : undefined }}
      >
        Trustlayer
      </Text>
    </View>
  );
}
