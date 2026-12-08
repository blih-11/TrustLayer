import { View } from 'react-native';
import { Text } from './Text';
import { useTone, type Tone } from './Banner';

/** Small status label, e.g. "Connected", "Verified", "Locked". */
export function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const c = useTone(tone);
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: c.bg,
        borderWidth: 1,
        borderColor: c.fg + '40',
        alignSelf: 'flex-start',
      }}
    >
      <Text variant="caption" weight="600" style={{ color: c.fg, letterSpacing: 0 }}>
        {label}
      </Text>
    </View>
  );
}
