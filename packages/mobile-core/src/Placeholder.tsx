import { Screen, Text } from '@trustlayer/ui-native';

/** Stand-in for a tab whose screens are built in a later milestone. */
export function PlaceholderScreen({ title, milestone }: { title: string; milestone: string }) {
  return (
    <Screen>
      <Text variant="heading2">{title}</Text>
      <Text color="textSecondary">Built in {milestone}.</Text>
    </Screen>
  );
}
