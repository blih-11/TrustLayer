import { Pressable, View } from 'react-native';
import { Activity, ChevronRight, TrendingUp } from 'lucide-react-native';
import type { Space } from '@trustlayer/types';
import { Card, Text, useTheme } from '@trustlayer/ui-native';

const content: Record<Space, { eyebrow: string; title: string; body: string; action: string }> = {
  health: {
    eyebrow: 'TrustLayer Healthcare',
    title: 'Need help with a hospital bill?',
    body: 'Pay part now and spread the rest. Same account, no new sign-up.',
    action: 'Open Healthcare',
  },
  credit: {
    eyebrow: 'TrustLayer Credit',
    title: 'Build your financial profile',
    body: 'Your Credit profile is what we link when you apply for treatment financing. Your health details are never shared.',
    action: 'Open Credit',
  },
};

/**
 * The card on each home screen that switches to the other space in the same app.
 * `to` is the space it opens.
 */
export function SpaceSwitchCard({ to, onPress }: { to: Space; onPress: () => void }) {
  const t = useTheme();
  const c = content[to];
  const Icon = to === 'health' ? Activity : TrendingUp;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={c.action} onPress={onPress}>
      {({ pressed }) => (
        <Card
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            opacity: pressed ? 0.9 : 1,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: t.color.brandAccentSubtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon color={t.color.brandAccent} size={20} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text variant="caption" color="brandAccent" weight="600" uppercase>
              {c.eyebrow}
            </Text>
            <Text variant="heading4" style={{ fontSize: 14.5, lineHeight: 20 }}>
              {c.title}
            </Text>
            <Text variant="small" color="textSecondary">
              {c.body}
            </Text>
            <View
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                marginTop: 4,
                paddingVertical: 4,
                paddingLeft: 10,
                paddingRight: 6,
                borderRadius: t.radius.full,
                backgroundColor: t.color.brandAccentSubtle,
              }}
            >
              <Text variant="small" color="brandAccent" weight="600">
                {c.action}
              </Text>
              <ChevronRight color={t.color.brandAccent} size={14} />
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}
