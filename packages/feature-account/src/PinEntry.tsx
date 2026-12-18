import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AuthScaffold, Keypad, PinDots, Text } from '@trustlayer/ui-native';

export type PinEntryProps = {
  title: string;
  subtitle?: string;
  /** Called with all six digits. Return an error message to shake and clear, or nothing. */
  onComplete: (pin: string) => Promise<string | void> | string | void;
  onBack?: () => void;
  step?: { step: number; of: number };
  note?: string;
  above?: ReactNode;
  below?: ReactNode;
  leftKey?: ReactNode;
  busy?: boolean;
};

/** Shared layout for every PIN screen: title, six dots, keypad. */
export function PinEntry({
  title,
  subtitle,
  onComplete,
  onBack,
  step,
  note,
  above,
  below,
  leftKey,
  busy,
}: PinEntryProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pin.length !== 6) return;
    let live = true;
    (async () => {
      const err = await onComplete(pin);
      if (!live) return;
      if (err) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setError(err);
        setPin('');
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  return (
    <AuthScaffold
      onBack={onBack}
      step={step}
      bottom={below ? <View style={{ paddingBottom: 24, gap: 12 }}>{below}</View> : undefined}
    >
      {above}
      <View style={{ gap: 8 }}>
        <Text variant="heading2">{title}</Text>
        {subtitle && <Text color="textSecondary">{subtitle}</Text>}
      </View>
      <View style={{ gap: 12, paddingVertical: 8 }}>
        <PinDots count={pin.length} error={Boolean(error)} />
        {error && (
          <Text
            variant="small"
            color="statusDanger"
            style={{ textAlign: 'center' }}
            accessibilityLiveRegion="assertive"
          >
            {error}
          </Text>
        )}
      </View>
      {/* Figma U7: the keypad sits right under the dots, with the hint below it. */}
      <View style={{ marginHorizontal: -24 }}>
        <Keypad
          disabled={busy}
          leftKey={leftKey}
          onDigit={(d) => {
            setError(null);
            setPin((p) => (p.length < 6 ? p + d : p));
          }}
          onDelete={() => setPin((p) => p.slice(0, -1))}
        />
      </View>
      {note && (
        <Text variant="small" color="textMuted">
          {note}
        </Text>
      )}
    </AuthScaffold>
  );
}
