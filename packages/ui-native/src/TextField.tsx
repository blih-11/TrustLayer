import { forwardRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { fontFor } from './fonts';
import { Text } from './Text';
import { useTheme } from './theme';

export type TextFieldProps = TextInputProps & {
  label: string;
  helper?: string;
  error?: string | null;
  /** Small text on the right inside the field, e.g. "11 of 11". */
  trailing?: ReactNode;
  secure?: boolean;
};

export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, helper, error, trailing, secure, style, onFocus, onBlur, ...rest },
  ref,
) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const border = error
    ? t.color.statusDanger
    : focused
      ? t.color.brandAccent
      : t.color.borderDefault;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="small" weight="500" color="textSecondary">
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 50,
          paddingHorizontal: 14,
          borderRadius: 12,
          borderWidth: focused || error ? 1.5 : 1,
          borderColor: border,
          backgroundColor: t.color.surfacePrimary,
        }}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={t.color.textDisabled}
          secureTextEntry={secure && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              fontFamily: fontFor('Inter', '400'),
              fontSize: 15,
              color: t.color.textPrimary,
              paddingVertical: 12,
            },
            // The field's own border shows focus; hide the browser outline in the web preview.
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            style,
          ]}
          {...rest}
        />
        {secure && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={8}>
            <Text variant="small" color="brandAccent" weight="600">
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </Pressable>
        )}
        {trailing}
      </View>
      {error ? (
        <Text variant="small" color="statusDanger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="small" color="textMuted">
          {helper}
        </Text>
      ) : null}
    </View>
  );
});
