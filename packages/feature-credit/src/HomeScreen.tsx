import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import {
  ArrowUp,
  Bell,
  ChevronRight,
  Gauge,
  HeartPulse,
  Plus,
  Sparkles,
} from 'lucide-react-native';
import type { FinancialProfile } from '@trustlayer/types';
import { naira, signedNaira, useProfilePhoto, useSession } from '@trustlayer/mobile-core';
import { IdentityBanner, useIdentity } from '@trustlayer/feature-account';
import {
  Avatar,
  Banner,
  Button,
  Card,
  HeroCard,
  IconButton,
  ProfileSwitch,
  Screen,
  Skeleton,
  Text,
  useTheme,
} from '@trustlayer/ui-native';
import {
  useAlerts,
  useFinancialProfiles,
  useLatestAnalysis,
  useProfileView,
  useSources,
  useSummary,
} from './hooks';
import { NeedsAnswerRow } from './Understand';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** Field on Home that opens TrustLayer Ask (CJ1). */
export function AskField({
  space,
  placeholder,
}: {
  space: 'credit' | 'health';
  placeholder: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ask TrustLayer"
      onPress={() => router.push({ pathname: '/ask', params: { space } })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 6,
        paddingLeft: 14,
        borderRadius: 999,
        backgroundColor: t.color.surfacePrimary,
        borderWidth: 1,
        borderColor: t.color.borderSubtle,
      }}
    >
      <Sparkles color={t.color.brandAccent} size={18} />
      <Text color="textMuted" style={{ flex: 1 }}>
        {placeholder}
      </Text>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: t.color.brandAccent,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ArrowUp color="#ffffff" size={18} />
      </View>
    </Pressable>
  );
}

/**
 * C1 Home · C1-e business profile · C1-a new user · C1-b data issue · C1-c loading · C1-d basic access.
 * Minimal by design: money first, one row that needs attention, three tiles, then the assessment.
 */
export function CreditHomeScreen({ onOpenHealth }: { onOpenHealth: () => void }) {
  const t = useTheme();
  const firstName = useSession((s) => s.firstName);
  const photo = useProfilePhoto((s) => s.uri);
  const { profile, setProfile } = useProfileView();
  const profiles = useFinancialProfiles();
  const hasBusiness = profiles.data?.kinds.includes('business') ?? false;
  const view: FinancialProfile = hasBusiness ? profile : 'personal';
  const summary = useSummary('1M', view);
  const sources = useSources();
  const analysis = useLatestAnalysis(view);
  const alerts = useAlerts();
  const identity = useIdentity();
  const s = summary.data;
  const issue = sources.data?.find((x) => x.status === 'reconnect');
  const unread = alerts.data?.some((a) => a.unread);
  const isNew = s && s.months.length === 0;
  const locked = identity.data && identity.data.access !== 'full';
  const business = view === 'business';

  const openAssessment = () =>
    locked
      ? router.push('/identity')
      : analysis.data
        ? router.push({ pathname: '/credit/result/[id]', params: { id: analysis.data.id } })
        : router.push('/credit/analyse');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.push('/credit/profile')}
        >
          <Avatar name={firstName ?? 'T L'} source={photo ? { uri: photo } : null} size={48} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text variant="small" color="textMuted">
            {greeting()}
          </Text>
          <Text variant="heading3">{firstName ?? 'Welcome'}</Text>
        </View>
        <IconButton
          Icon={Bell}
          label="Alerts"
          dot={unread}
          onPress={() => router.push('/credit/alerts')}
        />
      </View>

      {hasBusiness && (
        <ProfileSwitch
          options={[
            { value: 'personal', label: 'Personal' },
            { value: 'business', label: 'Business' },
          ]}
          value={view}
          onChange={setProfile}
        />
      )}

      <IdentityBanner />
      {summary.isError && (
        <Banner tone="warning" title="You are offline">
          Showing your last saved summary. Pull to refresh when you are back online.
        </Banner>
      )}
      {issue && (
        <Banner
          tone="warning"
          action={
            <Pressable
              onPress={() =>
                router.push({ pathname: '/credit/sources/[id]', params: { id: issue.id } })
              }
            >
              <Text variant="small" weight="600" style={{ color: t.color.statusWarning }}>
                Fix
              </Text>
            </Pressable>
          }
        >
          {`${issue.title} needs reconnecting. Your summary may miss recent activity.`}
        </Banner>
      )}

      {summary.isPending ? (
        <Card style={{ gap: 12 }}>
          <Skeleton width="40%" />
          <Skeleton height={40} width="70%" />
          <Skeleton height={40} />
        </Card>
      ) : isNew ? (
        <HeroCard>
          <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.8)' }}>
            Your money
          </Text>
          <Text variant="heading2" style={{ color: '#fff', marginTop: 6 }}>
            Add your first records
          </Text>
          <Text
            variant="small"
            style={{ color: 'rgba(255,255,255,0.85)', marginTop: 6, marginBottom: 14 }}
          >
            Link a bank, upload statements or add your own records. We turn them into a clear
            picture of how money comes in and goes out.
          </Text>
          <Button
            variant="secondary"
            fullWidth={false}
            label="Add data"
            onPress={() => router.push('/credit/add-data')}
          />
        </HeroCard>
      ) : s ? (
        <HeroCard style={{ gap: 6 }}>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: 220,
              height: 220,
              borderRadius: 110,
              right: -60,
              top: -90,
              backgroundColor: 'rgba(255,255,255,0.08)',
            }}
          />
          <Text variant="small" style={{ color: 'rgba(255,255,255,0.8)' }}>
            {`${s.profileLabel} · ${s.monthLabel.split(' ')[0]}`}
          </Text>
          <Text variant="display" style={{ color: '#fff' }}>
            {signedNaira(s.net)}
          </Text>
          <Text variant="small" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {business
              ? 'Sales minus running costs'
              : s.net >= 0
                ? 'More came in than went out'
                : 'More went out than came in'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            {[
              { label: business ? 'Sales' : 'In', v: s.moneyIn },
              { label: business ? 'Costs' : 'Out', v: s.moneyOut },
            ].map(({ label, v }) => (
              <View
                key={label}
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  alignItems: 'center',
                  paddingVertical: 6,
                  paddingHorizontal: 10,
                  borderRadius: 20,
                  backgroundColor: 'rgba(255,255,255,0.16)',
                }}
              >
                <Text
                  variant="caption"
                  style={{ color: 'rgba(255,255,255,0.85)', letterSpacing: 0 }}
                >
                  {label}
                </Text>
                <Text variant="identifier" style={{ color: '#fff' }}>
                  {naira(v)}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.push({ pathname: '/credit/breakdown/[topic]', params: { topic: 'cashflow' } })
            }
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 }}
          >
            <Text variant="small" weight="600" style={{ color: '#fff' }}>
              See where it went
            </Text>
            <ChevronRight color="#fff" size={14} />
          </Pressable>
        </HeroCard>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <QuickAction Icon={Plus} label="Add data" onPress={() => router.push('/credit/add-data')} />
        <QuickAction
          Icon={Sparkles}
          label="Ask"
          onPress={() => router.push({ pathname: '/ask', params: { space: 'credit' } })}
        />
        <QuickAction Icon={Gauge} label="Assessment" onPress={openAssessment} />
        <QuickAction Icon={HeartPulse} label="Healthcare" onPress={onOpenHealth} />
      </View>

      {s && !isNew && <NeedsAnswerRow profile={view} />}

      {s && !isNew && s.highlights.length > 0 && (
        <>
          <Text variant="heading4">This month</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {s.highlights.map((h) => (
              <Pressable
                key={h.label}
                accessibilityRole="button"
                style={{ flex: 1 }}
                onPress={() =>
                  h.topic &&
                  router.push({ pathname: '/credit/breakdown/[topic]', params: { topic: h.topic } })
                }
              >
                <Card style={{ padding: 14, gap: 6 }}>
                  <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
                    {h.label}
                  </Text>
                  <Text variant="bodyLarge" weight="600">
                    {h.value}
                  </Text>
                  <Text
                    variant="caption"
                    weight="500"
                    color={h.tone === 'good' ? 'brandAccent' : 'statusWarning'}
                    style={{ letterSpacing: 0 }}
                  >
                    {h.note}
                  </Text>
                </Card>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Pressable accessibilityRole="button" onPress={openAssessment}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 16,
              backgroundColor: t.color.brandAccentSubtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Gauge color={t.color.brandAccent} size={22} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
              Credit assessment
            </Text>
            {locked ? (
              <>
                <Text weight="600">Locked</Text>
                <Text variant="small" color="textMuted">
                  Verify your NIN and BVN to unlock
                </Text>
              </>
            ) : analysis.data ? (
              <>
                <Text weight="600">
                  {analysis.data.status === 'in_progress'
                    ? 'Analysing your finances'
                    : analysis.data.headline}
                </Text>
                <Text variant="small" color="textMuted">
                  {`${analysis.data.confidenceLabel} confidence · ${new Date(
                    analysis.data.createdAt,
                  ).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
                </Text>
              </>
            ) : (
              <>
                <Text weight="600">No assessment yet</Text>
                <Text variant="small" color="textMuted">
                  Analyse my finances
                </Text>
              </>
            )}
          </View>
          <ChevronRight color={t.color.textMuted} size={18} />
        </Card>
      </Pressable>
    </Screen>
  );
}

function QuickAction({
  Icon,
  label,
  onPress,
}: {
  Icon: ComponentType<{ color: string; size: number }>;
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 72, alignItems: 'center', gap: 8 }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 20,
          backgroundColor: t.color.surfacePrimary,
          borderWidth: 1,
          borderColor: t.color.borderSubtle,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon color={t.color.brandAccent} size={22} />
      </View>
      <Text variant="small" weight="500">
        {label}
      </Text>
    </Pressable>
  );
}
