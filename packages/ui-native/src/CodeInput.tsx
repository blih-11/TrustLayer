import { useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { fontFor } from './fonts';
import { Text } from './Text';
import { useTheme } from './theme';

/** Six boxes for a verification code. Uses one hidden input so paste and autofill work. */
export function CodeInput({
  value,
  onChange,
  length = 6,
  error,
  autoFocus = true,
}: {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
}) {
  const t = useTheme();
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Verification code">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(value.length, length - 1);
          return (
            <View
              key={i}
              style={{
                flex: 1,
                aspectRatio: 0.85,
                maxHeight: 58,
                borderRadius: 12,
                borderWidth: active || error ? 1.5 : 1,
                borderColor: error
                  ? t.color.statusDanger
                  : active
                    ? t.color.brandAccent
                    : t.color.borderDefault,
                backgroundColor: t.color.surfacePrimary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="heading3" style={{ fontFamily: fontFor('IBM Plex Mono', '500') }}>
                {value[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
}
