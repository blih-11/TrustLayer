import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { Text } from './Text';
import { useTheme } from './theme';

/** Top bar: round back button, optional centred title, optional right element. */
export function Header({
  onBack,
  title,
  right,
}: {
  onBack?: () => void;
  title?: string;
  right?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
      <View style={{ width: 44 }}>
        {onBack && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={onBack}
            hitSlop={8}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: t.color.surfacePrimary,
              borderWidth: 1,
              borderColor: t.color.borderSubtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChevronLeft color={t.color.textPrimary} size={20} />
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        {title && (
          <Text variant="heading4" style={{ fontSize: 15 }}>
            {title}
          </Text>
        )}
      </View>
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
