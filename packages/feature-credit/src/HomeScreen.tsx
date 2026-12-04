import { View } from 'react-native';
import { HeroCard, Screen, Text } from '@trustlayer/ui-native';
import { SpaceSwitchCard, useSession } from '@trustlayer/mobile-core';
import { IdentityBanner } from '@trustlayer/feature-account';

/**
 * Credit home (Figma: App design › 05 · C-C · Home › C1 Home).
 * M0 shell: header, hero and the switch card. Live data arrives in M2.
 */
export function CreditHomeScreen({ onOpenHealth }: { onOpenHealth: () => void }) {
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
        <Text variant="small" style={{ color: 'rgba(255,255,255,0.8)' }}>
          Net this month
        </Text>
        <Text variant="display" style={{ color: '#ffffff', marginTop: 8 }}>
          ₦0
        </Text>
        <Text variant="small" style={{ color: 'rgba(255,255,255,0.8)', marginTop: 8 }}>
          Connect an account to see where your money comes in.
        </Text>
      </HeroCard>

      <SpaceSwitchCard to="health" onPress={onOpenHealth} />
    </Screen>
  );
}
