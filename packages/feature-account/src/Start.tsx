import { Image, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Building2, Eye, PencilLine, ToggleRight } from 'lucide-react-native';
import { art, artBackground, Illustration, useAuthFlow } from '@trustlayer/mobile-core';
import { palette } from '@trustlayer/tokens';
import { AuthScaffold, Button, Card, IconCircle, Logo, Text } from '@trustlayer/ui-native';

const points = [
  {
    Icon: ToggleRight,
    title: 'You choose what to connect',
    body: 'Share only the accounts you want, and disconnect any time.',
  },
  {
    Icon: Eye,
    title: 'Understand the why',
    body: 'See the evidence behind every insight, not just a result.',
  },
  {
    Icon: PencilLine,
    title: 'Correct what is wrong',
    body: 'Ask for a review if something looks inaccurate.',
  },
];

/** I1 Welcome (Credit) */
export function CreditWelcomeScreen() {
  const { width } = useWindowDimensions();
  const artWidth = Math.min(width, 560) - 48;
  return (
    <AuthScaffold
      look="form"
      footer={
        <>
          <Button
            variant="primary"
            label="Create account"
            onPress={() => {
              useAuthFlow.getState().start('signUp', 'credit');
              router.push('/auth/contact');
            }}
          />
          <Button
            variant="ghost"
            label="I already have an account"
            onPress={() => {
              useAuthFlow.getState().start('signIn', 'credit');
              router.push('/auth/sign-in');
            }}
          />
        </>
      }
    >
      <Logo />
      <Image
        source={art.welcome}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        style={{
          width: artWidth,
          height: (artWidth * 274) / 342,
          borderRadius: 24,
          backgroundColor: artBackground,
        }}
      />
      <Text variant="heading2">Your financial identity, built from real activity</Text>
      <View style={{ gap: 14 }}>
        {points.map(({ title, body }) => (
          <View key={title} style={{ flexDirection: 'row', gap: 12 }}>
            {/* Figma I1: small brand-green dots, not icon circles. */}
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                marginTop: 5,
                backgroundColor: palette.teal[700],
              }}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text weight="600">{title}</Text>
              <Text variant="small" color="textSecondary">
                {body}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </AuthScaffold>
  );
}

/** P1 Entry (Healthcare): from a hospital link, or opened directly. */
export function HealthEntryScreen() {
  const { hospital, request } = useLocalSearchParams<{ hospital?: string; request?: string }>();
  const steps = [
    'Verify your phone number',
    'Tell us your name',
    hospital ? 'Review your hospital request' : 'Find your hospital',
    'Apply when you are ready',
  ];
  return (
    <AuthScaffold
      footer={
        <>
          <Button
            variant="primary"
            label="Get started"
            onPress={() => {
              useAuthFlow.getState().start('signUp', 'health');
              useAuthFlow.getState().setInvite(hospital ? { hospital, request } : null);
              router.push('/auth/contact');
            }}
          />
          <Button
            variant="ghost"
            label={hospital ? 'I did not request this' : 'I already have an account'}
            onPress={() => {
              if (hospital) return router.push('/support');
              useAuthFlow.getState().start('signIn', 'health');
              router.push('/auth/contact');
            }}
          />
        </>
      }
    >
      <Logo />
      <Illustration name="hospitalLink" />
      {hospital ? (
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14 }}>
          <IconCircle Icon={Building2} size={36} />
          <View style={{ flex: 1 }}>
            <Text weight="600">{hospital}</Text>
            <Text variant="small" color="textSecondary">
              has started a financing request for you
            </Text>
            {request ? (
              <Text variant="identifier" color="textMuted">
                Request {request}
              </Text>
            ) : null}
          </View>
        </Card>
      ) : null}
      <Text variant="heading2">Pay for your care over time</Text>
      <Text color="textSecondary">
        Create your account in a few steps. You only share financial information when you choose to
        apply for financing.
      </Text>
      <View style={{ gap: 10 }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Text variant="small" weight="600" color="brandAccent" style={{ width: 18 }}>
              {i + 1}
            </Text>
            <Text variant="small" color="textSecondary">
              {s}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="small" color="textMuted">
        No separate Trustlayer Credit account is needed.
      </Text>
    </AuthScaffold>
  );
}
