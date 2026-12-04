import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react-native';
import { api } from '@trustlayer/mobile-core';
import { Text, useTheme } from '@trustlayer/ui-native';

export const useIdentity = () => useQuery({ queryKey: ['identity'], queryFn: api.identity.status });

/** C1-d / H1-d banner on the home screens while the user has basic access. */
export function IdentityBanner() {
  const t = useTheme();
  const { data } = useIdentity();
  if (!data || data.access === 'full') return null;
  const review = data.access === 'in_review';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(review ? '/identity/review' : '/identity')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 14,
        backgroundColor: t.color.statusWarningBg,
        borderWidth: 1,
        borderColor: t.color.statusWarning + '40',
      }}
    >
      <ShieldAlert color={t.color.statusWarning} size={18} />
      <View style={{ flex: 1 }}>
        <Text variant="small" style={{ color: t.color.statusWarning }}>
          {review
            ? 'We are checking your identity details. Some features stay locked until then.'
            : 'Basic access. Verify your NIN and BVN to run analyses and share with lenders.'}
        </Text>
      </View>
      {!review && (
        <Text variant="small" weight="600" style={{ color: t.color.statusWarning }}>
          Verify
        </Text>
      )}
    </Pressable>
  );
}
