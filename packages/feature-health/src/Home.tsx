import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, Bell, FileText, LifeBuoy, Search, Sparkles } from 'lucide-react-native';
import {
  naira,
  relativeTime,
  shortDate,
  SpaceSwitchCard,
  useProfilePhoto,
  useSession,
} from '@trustlayer/mobile-core';
import { IdentityBanner } from '@trustlayer/feature-account';
import {
  Avatar,
  Button,
  Card,
  HeroCard,
  IconButton,
  IconCircle,
  ListGroup,
  ProgressBar,
  Row,
  Screen,
  SectionTitle,
  Skeleton,
  Text,
  useTheme,
} from '@trustlayer/ui-native';
import { nextStepHref, useHomeState, useNotices, usePayments } from './hooks';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
const white = (o: number) => `rgba(255,255,255,${o})`;

/** H1 request waiting · H1-a no request · H1-b active financing · H1-c overdue · H1-d basic access */
export function HealthHomeScreen({ onOpenCredit }: { onOpenCredit: () => void }) {
  const t = useTheme();
  const firstName = useSession((s) => s.firstName);
  const photo = useProfilePhoto((s) => s.uri);
  const { apps, actionable, inFlight, active, overdue } = useHomeState();
  const notices = useNotices();
  const payments = usePayments();
  const next = active?.plan?.instalments.find((i) => i.status !== 'paid');

  const tile = (Icon: typeof Search, label: string, to: string) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      onPress={() => router.push(to as never)}
      style={{ flex: 1 }}
    >
      <Card style={{ gap: 10, padding: 14 }}>
        <IconCircle Icon={Icon} size={36} />
        <Text variant="small" weight="600">
          {label}
        </Text>
      </Card>
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={firstName ?? 'T L'} source={photo ? { uri: photo } : null} />
          <View style={{ flex: 1 }}>
            <Text variant="small" color="textMuted">
              {greeting()}
            </Text>
            <Text variant="heading3">{firstName ?? 'Welcome'}</Text>
          </View>
          <IconButton
            Icon={Bell}
            label="Notifications"
            dot={notices.data?.some((n) => n.unread)}
            onPress={() => router.push('/health/notifications')}
          />
        </View>
        <IdentityBanner />

        {apps.isPending ? (
          <Card style={{ gap: 12 }}>
            <Skeleton width="40%" />
            <Skeleton height={36} width="70%" />
            <Skeleton height={48} />
          </Card>
        ) : overdue && active ? (
          <>
            <Card
              style={{
                flexDirection: 'row',
                gap: 10,
                alignItems: 'center',
                backgroundColor: t.color.statusDangerBg,
                borderColor: t.color.statusDanger + '55',
              }}
            >
              <AlertTriangle color={t.color.statusDanger} size={18} />
              <Text variant="small" color="statusDanger" style={{ flex: 1 }}>
                {`Your payment is overdue. Pay now or ask for help.`}
              </Text>
            </Card>
            <PlanHero a={active} overdue />
          </>
        ) : actionable ? (
          <HeroCard>
            <Text variant="small" style={{ color: white(0.8) }}>
              {actionable.status === 'awaiting_patient_consent'
                ? 'Financing request from'
                : 'Your request at'}
            </Text>
            <Text variant="heading2" style={{ color: '#fff', marginTop: 4 }}>
              {actionable.hospital.name}
            </Text>
            <Text variant="small" style={{ color: white(0.8), marginTop: 10 }}>
              Treatment total
            </Text>
            <Text variant="display" style={{ color: '#fff' }}>
              {naira(actionable.totalBill)}
            </Text>
            <Button
              variant="light"
              label={
                actionable.status === 'awaiting_patient_consent'
                  ? 'Apply for financing'
                  : actionable.status === 'approved'
                    ? 'Review your offer'
                    : actionable.status === 'awaiting_agreement'
                      ? 'Sign the agreement'
                      : actionable.status === 'awaiting_deposit'
                        ? 'Pay your contribution'
                        : 'Send the information asked'
              }
              style={{ marginTop: 16 }}
              onPress={() => router.push(nextStepHref(actionable) as never)}
            />
          </HeroCard>
        ) : active ? (
          <PlanHero a={active} />
        ) : inFlight ? (
          <HeroCard>
            <Text variant="caption" uppercase style={{ color: white(0.8) }}>
              In progress
            </Text>
            <Text variant="heading2" style={{ color: '#fff', marginTop: 6 }}>
              {inFlight.status === 'under_review'
                ? 'A person is reviewing your request'
                : inFlight.status === 'awaiting_assessment'
                  ? 'Assessing your request'
                  : 'Paying your hospital'}
            </Text>
            <Text variant="small" style={{ color: white(0.85), marginTop: 6 }}>
              {`${inFlight.hospital.name} · ${inFlight.reference}`}
            </Text>
            <Button
              variant="light"
              label="View request"
              style={{ marginTop: 16 }}
              onPress={() => router.push(`/health/applications/${inFlight.id}` as never)}
            />
          </HeroCard>
        ) : (
          <HeroCard>
            <Text variant="caption" uppercase style={{ color: white(0.8) }}>
              Start here
            </Text>
            <Text variant="heading2" style={{ color: '#fff', marginTop: 6 }}>
              Start a financing request
            </Text>
            <Text variant="small" style={{ color: white(0.85), marginTop: 6 }}>
              Find a participating hospital and enter your bill reference. You decide what to share.
            </Text>
            <Button
              variant="light"
              label="Find a hospital"
              style={{ marginTop: 16 }}
              onPress={() => router.push('/health/hospitals')}
            />
          </HeroCard>
        )}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {tile(Search, 'Find hospital', '/health/hospitals')}
          {tile(FileText, 'Applications', '/health/apply')}
          {tile(LifeBuoy, 'Support', '/health/support')}
        </View>

        {actionable?.status === 'awaiting_patient_consent' && (
          <>
            <SectionTitle>What happens next</SectionTitle>
            <Card style={{ gap: 10 }}>
              {['Apply', 'Link your Credit profile', 'Wait for approval', 'Review your offer'].map(
                (s, i) => (
                  <View key={s} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: i === 0 ? t.color.brandAccent : t.color.brandAccentSubtle,
                      }}
                    >
                      <Text
                        variant="small"
                        weight="600"
                        style={{ color: i === 0 ? '#fff' : t.color.brandAccent }}
                      >
                        {i + 1}
                      </Text>
                    </View>
                    <Text weight={i === 0 ? '600' : '400'}>{s}</Text>
                  </View>
                ),
              )}
            </Card>
          </>
        )}

        {active && next && !overdue && (
          <>
            <SectionTitle action="See all" onAction={() => router.push('/health/payments')}>
              Recent transactions
            </SectionTitle>
            <ListGroup>
              {(payments.data ?? [])
                .filter((p) => p.status === 'confirmed')
                .slice(0, 3)
                .map((p) => (
                  <Row
                    key={p.id}
                    title={
                      p.kind === 'deposit'
                        ? 'Initial contribution'
                        : p.kind === 'early_repayment'
                          ? 'Early repayment'
                          : 'Instalment'
                    }
                    detail={`${relativeTime(p.confirmedAt)} · ${p.method === 'card' ? 'card' : 'paid on time'}`}
                    chevron={false}
                    right={<Text variant="figure">{`−${naira(p.amount)}`}</Text>}
                  />
                ))}
            </ListGroup>
          </>
        )}

        {!actionable && !active && (
          <>
            <SectionTitle>Good to know</SectionTitle>
            <Card style={{ flexDirection: 'row', gap: 10 }}>
              <IconCircle Icon={FileText} size={32} />
              <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
                You stay in control. Nothing is checked until you give permission, and you see the
                terms before you accept.
              </Text>
            </Card>
          </>
        )}

        <SpaceSwitchCard to="credit" onPress={onOpenCredit} />
      </Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask TrustLayer"
        onPress={() => router.push({ pathname: '/ask', params: { space: 'health' } })}
        style={{
          position: 'absolute',
          right: 20,
          bottom: 112,
          flexDirection: 'row',
          gap: 8,
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderRadius: 999,
          backgroundColor: t.color.brandAccent,
        }}
      >
        <Sparkles color="#fff" size={18} />
        <Text weight="600" style={{ color: '#fff' }}>
          Ask TrustLayer
        </Text>
      </Pressable>
    </View>
  );
}

function PlanHero({
  a,
  overdue,
}: {
  a: NonNullable<ReturnType<typeof useHomeState>['active']>;
  overdue?: boolean;
}) {
  const p = a.plan!;
  const next = p.instalments.find((i) => i.status !== 'paid');
  return (
    <HeroCard>
      <Text variant="caption" uppercase style={{ color: white(0.8) }}>
        {overdue ? 'Overdue amount' : 'Outstanding balance'}
      </Text>
      <Text variant="display" style={{ color: '#fff', marginTop: 4 }}>
        {naira(overdue && next ? next.amount : p.outstanding)}
      </Text>
      <View style={{ marginTop: 10 }}>
        <ProgressBar value={p.paid / p.total} color="#ffffff" />
      </View>
      <Text variant="small" style={{ color: white(0.8), marginTop: 6 }}>
        {`Paid ${naira(p.paid)} of ${naira(p.total)}`}
      </Text>
      {next && (
        <View
          style={{ marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: white(0.12) }}
        >
          <Text variant="small" style={{ color: white(0.8) }}>
            {overdue
              ? `Instalment ${next.n} · was due ${shortDate(next.dueDate)}`
              : `Next payment · instalment ${next.n} of ${p.instalments.length}`}
          </Text>
          <Text
            weight="600"
            style={{ color: '#fff' }}
          >{`${shortDate(next.dueDate)} · ${naira(next.amount)}`}</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Button
          variant="light"
          fullWidth={false}
          label="Pay now"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/health/pay', params: { app: a.id } })}
        />
        <Button
          variant="lightOutline"
          fullWidth={false}
          label={overdue ? 'Ask for help' : 'Schedule'}
          style={{ flex: 1 }}
          onPress={() => router.push(overdue ? '/health/support/assistance' : '/health/payments')}
        />
      </View>
    </HeroCard>
  );
}
