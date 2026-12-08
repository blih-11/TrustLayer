import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';

/** "Step 2 of 4" with a segmented bar, as on the onboarding and identity screens. */
export function StepProgress({ step, of, label }: { step: number; of: number; label?: string }) {
  const t = useTheme();
  return (
    <View
      style={{ gap: 8 }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: of, now: step }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="small" color="textMuted">
          Step {step} of {of}
        </Text>
        {label && (
          <Text variant="small" color="brandAccent" weight="600">
            {label}
          </Text>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: of }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i < step ? t.color.brandAccent : t.color.borderSubtle,
            }}
          />
        ))}
      </View>
    </View>
  );
}
