import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDown, ArrowUp, BarChart3, Bell, Sparkles } from 'lucide-react-native';
import type { Period } from '@trustlayer/types';
import {
  naira,
  relativeTime,
  signedNaira,
  SpaceSwitchCard,
  useSession,
} from '@trustlayer/mobile-core';
import { IdentityBanner, useIdentity } from '@trustlayer/feature-account';
import {
  Avatar,
  Banner,
  BarChart,
  Button,
  Card,
  HeroCard,
  IconButton,
  IconCircle,
  ListGroup,
  Pill,
  ProgressBar,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  Skeleton,
  StackedBar,
  Text,
  useTheme,
} from '@trustlayer/ui-native';
import { chartColors, Dot } from './shared';
import { useAlerts, useLatestAnalysis, useSources, useSummary } from './hooks';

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

/** C1 Home · C1-a new user · C1-b data issue · C1-c loading · C1-d basic access */
export function CreditHomeScreen({ onOpenHealth }: { onOpenHealth: () => void }) {
  const t = useTheme();
  const firstName = useSession((s) => s.firstName);
  const [period, setPeriod] = useState<Period>('1M');
  const summary = useSummary(period);
  const sources = useSources();
  const analysis = useLatestAnalysis();
  const alerts = useAlerts();
  const identity = useIdentity();
  const s = summary.data;
  const colors = chartColors(t);
  const issue = sources.data?.find((x) => x.status === 'reconnect');
  const unread = alerts.data?.some((a) => a.unread);
  const isNew = s && s.months.length === 0;
  const locked = identity.data && identity.data.access !== 'full';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={firstName ?? 'T L'} />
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

      {!isNew && (
        <Segmented
          options={[
            { value: '1M', label: '1M' },
            { value: '3M', label: '3M' },
            { value: '6M', label: '6M' },
          ]}
          value={period}
          onChange={setPeriod}
        />
      )}
      <AskField space="credit" placeholder="Ask about your income or results" />

      {summary.isPending ? (
        <Card style={{ gap: 12 }}>
          <Skeleton width="40%" />
          <Skeleton height={40} width="70%" />
          <Skeleton height={80} />
        </Card>
      ) : isNew ? (
        <HeroCard>
          <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.8)' }}>
            Your summary
          </Text>
          <Text variant="heading2" style={{ color: '#fff', marginTop: 6 }}>
            Add your first data
          </Text>
          <Text
            variant="small"
            style={{ color: 'rgba(255,255,255,0.85)', marginTop: 6, marginBottom: 14 }}
          >
            Connect an account or upload invoices and receipts. We turn them into a summary of where
            your money comes from and where it goes.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              variant="secondary"
              fullWidth={false}
              label="Connect an account"
              onPress={() => router.push('/credit/connect')}
            />
            <Button
              variant="outline"
              fullWidth={false}
              label="Upload invoices"
              onPress={() => router.push('/credit/upload')}
            />
          </View>
        </HeroCard>
      ) : s ? (
        <HeroCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.75)' }}>
              {s.monthLabel}
            </Text>
            <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)', letterSpacing: 0 }}>
              {`Updated ${relativeTime(s.updatedAt).toLowerCase()}`}
            </Text>
          </View>
          <Text variant="small" style={{ color: 'rgba(255,255,255,0.8)', marginTop: 10 }}>
            Net this {period === '1M' ? 'month' : 'period'}
          </Text>
          <Text variant="display" style={{ color: '#fff' }}>
            {signedNaira(s.net)}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            {[
              { Icon: ArrowDown, label: 'Money in', v: s.moneyIn },
              { Icon: ArrowUp, label: 'Money out', v: s.moneyOut },
            ].map(({ Icon, label, v }) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                }}
              >
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <Icon color="rgba(255,255,255,0.8)" size={12} />
                  <Text
                    variant="caption"
                    style={{ color: 'rgba(255,255,255,0.8)', letterSpacing: 0 }}
                  >
                    {label}
                  </Text>
                </View>
                <Text variant="figure" style={{ color: '#fff' }}>
                  {naira(v)}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ marginTop: 14 }}>
            <BarChart
              height={56}
              colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0.35)']}
              data={s.months.map((m) => ({ label: m.label, values: [m.moneyIn, m.moneyOut] }))}
            />
          </View>
        </HeroCard>
      ) : null}

      {s && !isNew && (
        <>
          <SectionTitle
            action="See all"
            onAction={() =>
              router.push({ pathname: '/credit/breakdown/[topic]', params: { topic: 'income' } })
            }
          >
            Where your money came in
          </SectionTitle>
          <Card style={{ gap: 12 }}>
            <StackedBar
              parts={s.incomeSources.map((l, i) => ({
                value: l.amount,
                color: colors[i % colors.length]!,
              }))}
            />
            {s.incomeSources.slice(0, 3).map((l, i) => (
              <View key={l.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Dot color={colors[i % colors.length]!} />
                <View style={{ flex: 1 }}>
                  <Text weight="600">{l.label}</Text>
                  <Text variant="small" color="textMuted">
                    {l.detail}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text variant="figure">{naira(l.amount)}</Text>
                  <Text variant="small" color="textMuted">{`${Math.round(l.share * 100)}%`}</Text>
                </View>
              </View>
            ))}
          </Card>

          <SectionTitle
            action="See all"
            onAction={() =>
              router.push({ pathname: '/credit/breakdown/[topic]', params: { topic: 'spending' } })
            }
          >
            Where it went
          </SectionTitle>
          <Card style={{ gap: 12 }}>
            {s.spending.map((l, i) => (
              <View key={l.label} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="small" weight="600">
                    {l.label}
                  </Text>
                  <Text variant="figure">{naira(l.amount)}</Text>
                </View>
                <ProgressBar
                  value={l.share / (s.spending[0]?.share || 1)}
                  color={colors[i % colors.length]}
                />
              </View>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Latest analysis</SectionTitle>
      {locked ? (
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <IconCircle Icon={BarChart3} size={32} />
            <Pill label="Locked" tone="neutral" />
          </View>
          <Text weight="600">Analysis</Text>
          <Text variant="small" color="textSecondary">
            Run an AI analysis of your income, spending and cash flow.
          </Text>
          <Pressable onPress={() => router.push('/identity')}>
            <Text variant="small" weight="600" color="brandAccent">
              Verify your identity to unlock ›
            </Text>
          </Pressable>
        </Card>
      ) : analysis.data ? (
        <ListGroup>
          <Row
            left={<IconCircle Icon={BarChart3} size={36} />}
            title={
              analysis.data.status === 'in_progress'
                ? 'Analysing your finances'
                : analysis.data.headline
            }
            detail={`${analysis.data.sourcesLabel} · ${new Date(analysis.data.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
            right={
              <Pill
                label={
                  analysis.data.status === 'in_progress'
                    ? 'In progress'
                    : analysis.data.confidence.charAt(0).toUpperCase() +
                      analysis.data.confidence.slice(1)
                }
                tone={analysis.data.status === 'in_progress' ? 'info' : 'success'}
              />
            }
            onPress={() =>
              router.push({ pathname: '/credit/result/[id]', params: { id: analysis.data!.id } })
            }
          />
        </ListGroup>
      ) : (
        <Card style={{ gap: 6 }}>
          <Text weight="600">No analysis yet</Text>
          <Text variant="small" color="textSecondary">
            When you have added data, run an analysis to see the full breakdown.
          </Text>
          <Pressable onPress={() => router.push('/credit/analyse')}>
            <Text variant="small" weight="600" color="brandAccent">
              Analyse my finances ›
            </Text>
          </Pressable>
        </Card>
      )}

      {s && s.activity.length > 0 && (
        <>
          <SectionTitle>Recent activity</SectionTitle>
          <ListGroup>
            {s.activity.map((a) => (
              <Row
                key={a.title}
                title={a.title}
                detail={a.detail}
                chevron={false}
                right={
                  a.amount !== null ? (
                    <Text variant="figure" color={a.amount >= 0 ? 'statusSuccess' : 'textPrimary'}>
                      {signedNaira(a.amount)}
                    </Text>
                  ) : undefined
                }
              />
            ))}
          </ListGroup>
        </>
      )}

      <SpaceSwitchCard to="health" onPress={onOpenHealth} />
    </Screen>
  );
}
