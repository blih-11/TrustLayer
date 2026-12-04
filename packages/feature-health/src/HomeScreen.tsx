import { View } from 'react-native';
import { Button, HeroCard, Screen, Text } from '@trustlayer/ui-native';
import { SpaceSwitchCard, useSession } from '@trustlayer/mobile-core';
import { IdentityBanner } from '@trustlayer/feature-account';

/**
 * Healthcare home (Figma: App design › 05 · H-C · Home › H1-a Home no request).
 * M0 shell: header, hero and the switch card. Requests arrive in M3.
 */
export function HealthHomeScreen({ onOpenCredit }: { onOpenCredit: () => void }) {
  const firstName = useSession((s) => s.firstName);
  return (
    <Screen>
      <View>
        <Text variant="small" color="textSecondary">
          Good morning
        </Text>
        <Text variant="heading3">{firstName ?? 'Welcome to TrustLayer'}</Text>
      </View>

      <IdentityBanner />

      <HeroCard>
        <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.8)' }}>
          Start here
        </Text>
        <Text variant="heading2" style={{ color: '#ffffff', marginTop: 6 }}>
          Start a financing request
        </Text>
        <Text
          variant="small"
          style={{ color: 'rgba(255,255,255,0.85)', marginTop: 6, marginBottom: 16 }}
        >
          Find a participating hospital and enter your bill reference.
        </Text>
        <Button label="Find a hospital" variant="secondary" />
      </HeroCard>

      <SpaceSwitchCard to="credit" onPress={onOpenCredit} />
    </Screen>
  );
}
