import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Link2,
  Lock,
  Share2,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react-native';
import type { Analysis, Finding, VerifyItem } from '@trustlayer/types';
import {
  api,
  errorMessage,
  relativeTime,
  shortDate,
  useMutation,
  useQueryClient,
} from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  DetailScreen,
  EmptyState,
  HeroCard,
  IconButton,
  IconCircle,
  KeyValue,
  ListGroup,
  Outcome,
  Pill,
  ProfileSwitch,
  RadioOption,
  Row,
  SectionTitle,
  Segmented,
  Skeleton,
  SkeletonList,
  Text,
  TextField,
  useTheme,
} from '@trustlayer/ui-native';
import {
  keys,
  useAlerts,
  useAnalysis,
  useFinancialProfiles,
  useLatestAnalysis,
  useProfileView,
  useReviews,
} from './hooks';
import { BasisPill, EvidenceBadge, sourceIcon, statusPill } from './shared';
import { NeedsAnswerRow } from './Understand';

const back = () => router.back();

/** C6 Result · C6-a low confidence · C6-b loading */
export function ResultScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAnalysis(id);
  const a = q.data;
  const low = a?.confidence === 'low' && a.outcome === 'insufficient';
  const bars = { low: 1, medium: 2, high: 3 };
  const setProfile = useProfileView((x) => x.setProfile);
  const profiles = useFinancialProfiles();
  const hasBusiness = profiles.data?.kinds.includes('business') ?? false;
  const personal = useLatestAnalysis('personal');
  const business = useLatestAnalysis('business');
  return (
    <DetailScreen
      title="Result"
      onBack={back}
      right={
        a && (
          <IconButton
            Icon={Share2}
            label="Share result"
            onPress={() =>
              Share.share({
                message: `My TrustLayer result: ${a.headline} (confidence ${a.confidence}), ${shortDate(a.createdAt)}.`,
              })
            }
          />
        )
      }
      footer={
        <>
          {low && <Button label="Add more data" onPress={() => router.push('/credit/add-data')} />}
          <Button
            variant="outline"
            label="Request correction or review"
            onPress={() =>
              router.push({ pathname: '/credit/review/new', params: { analysis: id } })
            }
          />
        </>
      }
    >
      {hasBusiness && a && (
        <ProfileSwitch
          options={[
            { value: 'personal', label: 'Personal profile' },
            { value: 'business', label: 'Business profile' },
          ]}
          value={a.profile}
          onChange={(p) => {
            setProfile(p);
            const target = p === 'business' ? business.data : personal.data;
            if (target)
              router.replace({ pathname: '/credit/result/[id]', params: { id: target.id } });
          }}
        />
      )}
      {!a ? (
        <>
          <Card style={{ gap: 12 }}>
            <Skeleton width="30%" />
            <Skeleton height={34} width="70%" />
            <Skeleton />
            <Skeleton height={44} />
          </Card>
          <SkeletonList rows={3} />
        </>
      ) : (
        <>
          <HeroCard>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.75)' }}>
                {`${a.profile === 'business' ? 'Business' : 'Personal'} · Credit assessment`}
              </Text>
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.15)',
                }}
              >
                <Text variant="caption" style={{ color: '#fff', letterSpacing: 0 }}>
                  {shortDate(a.createdAt)}
                </Text>
              </View>
            </View>
            <Text variant="heading1" style={{ color: '#fff', marginTop: 10 }}>
              {a.headline}
            </Text>
            <Text variant="small" style={{ color: 'rgba(255,255,255,0.85)', marginTop: 6 }}>
              {a.summary}
            </Text>
            <View
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 14,
                backgroundColor: 'rgba(255,255,255,0.12)',
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small" style={{ color: 'rgba(255,255,255,0.8)' }}>
                  Evidence confidence
                </Text>
                <Text variant="small" weight="600" style={{ color: low ? t.color.chart4 : '#fff' }}>
                  {a.confidenceLabel}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {[1, 2, 3].map((i) => (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor:
                        i <= bars[a.confidence]
                          ? low
                            ? t.color.chart4
                            : t.color.chart1
                          : 'rgba(255,255,255,0.25)',
                    }}
                  />
                ))}
              </View>
            </View>
          </HeroCard>
          <Text variant="small" color="textMuted">
            This shows an outcome band and how confident we are, not a credit score. It is not a
            lending decision.
          </Text>
          <EvidenceQuality a={a} />
          <StrengthsRisks strengths={a.strengths} risks={a.risksSummary} />
          {low ? (
            <>
              <SectionTitle>What would help</SectionTitle>
              <ListGroup>
                <Row
                  left={<IconCircle Icon={Link2} size={36} />}
                  title="Connect another account"
                  detail="Adds coverage"
                  onPress={() => router.push('/credit/connect')}
                />
                <Row
                  left={<IconCircle Icon={FileText} size={36} />}
                  title="Add older statements"
                  detail="More months of history"
                  onPress={() => router.push('/credit/upload?type=bank_statement')}
                />
              </ListGroup>
            </>
          ) : (
            <>
              <SectionTitle
                action="See all"
                onAction={() =>
                  router.push({ pathname: '/credit/result/[id]/factors', params: { id } })
                }
              >
                Key factors
              </SectionTitle>
              <ListGroup>
                <Row
                  left={<IconCircle Icon={TrendingUp} size={36} />}
                  title="What helps"
                  detail={`${a.factors.positive.length} items`}
                  onPress={() =>
                    router.push({
                      pathname: '/credit/result/[id]/factors',
                      params: { id, tab: 'positive' },
                    })
                  }
                />
                <Row
                  left={<IconCircle Icon={ShieldAlert} size={36} />}
                  title="What holds it back"
                  detail={`${a.factors.risks.length} items`}
                  onPress={() =>
                    router.push({
                      pathname: '/credit/result/[id]/factors',
                      params: { id, tab: 'risks' },
                    })
                  }
                />
                <Row
                  left={<IconCircle Icon={FileText} size={36} />}
                  title="Missing information"
                  detail={`${a.factors.missing.length} items`}
                  onPress={() =>
                    router.push({
                      pathname: '/credit/result/[id]/factors',
                      params: { id, tab: 'missing' },
                    })
                  }
                />
                <Row
                  left={<IconCircle Icon={ClipboardCheck} size={36} />}
                  title="Needs verification"
                  detail={`${a.toVerify.filter((v) => v.group === 'verify').length} items`}
                  onPress={() =>
                    router.push({ pathname: '/credit/result/[id]/improve', params: { id } })
                  }
                />
              </ListGroup>
              <SectionTitle
                action="Details"
                onAction={() =>
                  router.push({ pathname: '/credit/result/[id]/evidence', params: { id } })
                }
              >
                Evidence and sources
              </SectionTitle>
              <ListGroup>
                {a.evidence.map((e) => (
                  <Row
                    key={e.sourceId}
                    title={e.title}
                    detail={e.period}
                    chevron={false}
                    right={
                      <Pill label={statusPill[e.status].label} tone={statusPill[e.status].tone} />
                    }
                  />
                ))}
              </ListGroup>
            </>
          )}
        </>
      )}
    </DetailScreen>
  );
}

/** Verified · Likely · Unknown split of the money behind the assessment. */
function EvidenceQuality({ a }: { a: Analysis }) {
  const t = useTheme();
  const open = a.toVerify.filter((v) => v.status === 'unknown' || v.status === 'likely').length;
  const parts = [
    { v: a.quality.verified, c: t.color.chart1 },
    { v: a.quality.likely, c: t.color.chart4 },
    { v: a.quality.unknown, c: t.color.borderDefault },
  ];
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="bodyLarge" weight="600">
          Evidence quality
        </Text>
        <Text variant="identifier" color="brandAccent">
          {a.quality.verified}% verified
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {parts.map((p, i) =>
          p.v > 0 ? (
            <View key={i} style={{ flex: p.v, height: 8, borderRadius: 4, backgroundColor: p.c }} />
          ) : null,
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <EvidenceBadge status="verified" label={`Verified ${a.quality.verified}%`} />
        <EvidenceBadge status="likely" label={`Likely ${a.quality.likely}%`} />
        <EvidenceBadge status="unknown" label={`Unknown ${a.quality.unknown}%`} />
      </View>
      {open > 0 && <NeedsAnswerRow profile={a.profile} />}
    </Card>
  );
}

function StrengthsRisks({ strengths, risks }: { strengths: string[]; risks: string[] }) {
  const t = useTheme();
  const col = (title: string, items: string[], color: string, dot: string) => (
    <View style={{ flex: 1, gap: 8 }}>
      <Text variant="caption" weight="600" uppercase style={{ color }}>
        {title}
      </Text>
      {items.map((x) => (
        <View key={x} style={{ flexDirection: 'row', gap: 8 }}>
          <View
            style={{ width: 6, height: 6, borderRadius: 3, marginTop: 6, backgroundColor: dot }}
          />
          <Text variant="small" style={{ flex: 1 }}>
            {x}
          </Text>
        </View>
      ))}
    </View>
  );
  return (
    <Card style={{ flexDirection: 'row', gap: 14 }}>
      {col('Strengths', strengths, t.color.brandAccent, t.color.chart1)}
      {col('Risks', risks, t.color.statusWarning, t.color.chart4)}
    </Card>
  );
}

/** C6-e Improve your result: what needs verification and what is missing. */
export function ImproveScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAnalysis(id);
  const setProfile = useProfileView((x) => x.setProfile);
  const act = (v: VerifyItem) => {
    if (q.data) setProfile(q.data.profile);
    if (v.action === 'answer') router.push('/credit/understand');
    else if (v.action === 'confirm' && v.transactionId)
      router.push({ pathname: '/credit/understand/confirm/[id]', params: { id: v.transactionId } });
    else if (v.action === 'upload') router.push('/credit/upload?type=bank_statement');
    else router.push({ pathname: '/credit/records/new', params: { profile: q.data?.profile } });
  };
  const group = (g: VerifyItem['group']) => q.data?.toVerify.filter((v) => v.group === g) ?? [];
  return (
    <DetailScreen title="Improve your result" onBack={back}>
      <Text color="textSecondary">
        These items lower our confidence. Sorting them out can change your result.
      </Text>
      {!q.data ? (
        <SkeletonList rows={4} />
      ) : (
        (['verify', 'missing'] as const).map((g) =>
          group(g).length ? (
            <View key={g} style={{ gap: 12 }}>
              <Text variant="caption" weight="600" color="textMuted" uppercase>
                {g === 'verify' ? 'Needs verification' : 'Missing information'}
              </Text>
              {group(g).map((v) => (
                <Card key={v.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <Text weight="600" style={{ flex: 1 }}>
                      {v.title}
                    </Text>
                    <EvidenceBadge
                      status={v.status}
                      label={v.confidence != null ? `Likely · ${v.confidence}%` : undefined}
                    />
                  </View>
                  <Text variant="small" color="textSecondary">
                    {v.body}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => act(v)}
                    style={{
                      alignSelf: 'flex-start',
                      paddingVertical: 8,
                      paddingHorizontal: 14,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: t.color.brandAccent,
                      backgroundColor: t.color.brandAccentSubtle,
                    }}
                  >
                    <Text variant="small" weight="600" color="brandAccent">
                      {v.actionLabel}
                    </Text>
                  </Pressable>
                </Card>
              ))}
            </View>
          ) : null,
        )
      )}
    </DetailScreen>
  );
}

/** C6-c Key factors */
export function FactorsScreen() {
  const { id, tab } = useLocalSearchParams<{
    id: string;
    tab?: 'positive' | 'risks' | 'missing';
  }>();
  const q = useAnalysis(id);
  const [current, setCurrent] = useState<'positive' | 'risks' | 'missing'>(tab ?? 'positive');
  const list: Finding[] = q.data?.factors[current] ?? [];
  return (
    <DetailScreen title="Key factors" onBack={back}>
      <Segmented
        options={[
          { value: 'positive', label: 'Positive' },
          { value: 'risks', label: 'Risks' },
          { value: 'missing', label: 'Missing' },
        ]}
        value={current}
        onChange={setCurrent}
      />
      {!q.data ? (
        <SkeletonList rows={3} />
      ) : (
        list.map((f) => (
          <Card key={f.title} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <IconCircle
                Icon={
                  current === 'positive' ? TrendingUp : current === 'risks' ? ShieldAlert : FileText
                }
                size={32}
              />
              <BasisPill basis={f.basis} />
            </View>
            <Text variant="heading4">{f.title}</Text>
            <Text variant="small" color="textSecondary">
              {f.body}
            </Text>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/credit/result/[id]/evidence', params: { id } })
              }
            >
              <Text variant="small" weight="600" color="brandAccent">
                See the evidence ›
              </Text>
            </Pressable>
          </Card>
        ))
      )}
    </DetailScreen>
  );
}

/** C6-d Evidence and sources */
export function EvidenceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAnalysis(id);
  const older = q.data?.evidence.some((e) => e.status !== 'fresh');
  return (
    <DetailScreen title="Evidence and sources" onBack={back}>
      {!q.data ? (
        <SkeletonList rows={2} />
      ) : (
        q.data.evidence.map((e) => (
          <Card key={e.sourceId} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <IconCircle Icon={sourceIcon.bank} size={36} />
              <View style={{ flex: 1 }}>
                <Text weight="600">{e.title}</Text>
                <Text variant="small" color="textMuted">
                  {e.period}
                </Text>
              </View>
              <Pill label={statusPill[e.status].label} tone={statusPill[e.status].tone} />
            </View>
            <KeyValue label="Data used" value={`${e.transactions} transactions used`} />
            <KeyValue label="Last updated" value={e.updated} />
            <Pressable
              onPress={() =>
                router.push({ pathname: '/credit/sources/[id]', params: { id: e.sourceId } })
              }
            >
              <Text variant="small" weight="600" color="brandAccent">
                View the data we used ›
              </Text>
            </Pressable>
          </Card>
        ))
      )}
      {older && (
        <Banner tone="info">
          Older data lowers confidence. Refresh a source to update your result.
        </Banner>
      )}
    </DetailScreen>
  );
}

const topics = [
  'Income looks wrong',
  'Spending or categories',
  'Obligations',
  'Unusual activity',
  'A document was misread',
  'Something else',
];

/** C7 Correction: describe → C7-a submitted */
export function ReviewNewScreen() {
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ analysis?: string; topic?: string }>();
  const [topic, setTopic] = useState(params.topic ?? topics[0]!);
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () =>
      api.reviews.create({ topic, description: text.trim(), analysisId: params.analysis }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: keys.reviews });
      router.replace({ pathname: '/credit/review/[id]', params: { id: r.id, fresh: '1' } });
    },
  });
  return (
    <DetailScreen
      title="Request a review"
      onBack={back}
      footer={
        <Button
          label="Send request"
          disabled={text.trim().length < 10}
          loading={send.isPending}
          onPress={() => send.mutate()}
        />
      }
    >
      <Text variant="heading2">What looks wrong?</Text>
      <Text color="textSecondary">
        A person on our team reviews every request. Nothing changes until they reply.
      </Text>
      <ListGroup>
        {topics.map((x) => (
          <RadioOption key={x} title={x} selected={topic === x} onPress={() => setTopic(x)} />
        ))}
      </ListGroup>
      <TextField
        label="Tell us more"
        placeholder="For example: the transfer on 3 Oct was a refund, not income."
        value={text}
        onChangeText={setText}
        multiline
        style={{ minHeight: 96, textAlignVertical: 'top' }}
        helper="At least 10 characters"
      />
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
    </DetailScreen>
  );
}

/** C7-a submitted · C7-b under review · C7-c resolved */
export function ReviewDetailScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const reviews = useReviews();
  const r = reviews.data?.find((x) => x.id === id);
  if (!r) return null;
  const steps = [
    { label: 'Submitted', done: true, when: shortDate(r.createdAt) },
    {
      label: 'Under review',
      done: r.status !== 'submitted',
      when: r.status !== 'submitted' ? 'A specialist is looking' : 'Usually within 2 working days',
    },
    {
      label: 'Resolved',
      done: r.status === 'resolved',
      when: r.resolution ?? 'We will notify you',
    },
  ];
  return (
    <DetailScreen
      title="Review request"
      onBack={back}
      footer={
        <Button
          variant="outline"
          label="Back to result"
          onPress={() => router.dismissTo('/credit/analysis')}
        />
      }
    >
      {fresh ? (
        <Outcome
          Icon={CheckCircle2}
          title="Request sent"
          body={`Reference ${r.reference}. We will tell you when a specialist has reviewed it.`}
        />
      ) : (
        <Outcome
          Icon={r.status === 'resolved' ? CheckCircle2 : ClipboardCheck}
          tone={r.status === 'resolved' ? 'success' : 'info'}
          title={r.status === 'resolved' ? 'Review resolved' : 'Under review'}
          body={`Reference ${r.reference}`}
        />
      )}
      <Card style={{ gap: 4 }}>
        <Text variant="caption" color="textMuted" uppercase>
          Your request
        </Text>
        <Text weight="600">{r.topic}</Text>
        <Text variant="small" color="textSecondary">
          {r.description}
        </Text>
      </Card>
      <ListGroup title="Progress">
        {steps.map((s) => (
          <Row
            key={s.label}
            left={<IconCircle Icon={s.done ? CheckCircle2 : Lock} size={32} />}
            title={s.label}
            detail={s.when}
            chevron={false}
          />
        ))}
      </ListGroup>
    </DetailScreen>
  );
}

/** C9 Alerts · C9-a empty · C9-b unread and security */
export function AlertsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const alerts = useAlerts();
  const [tab, setTab] = useState<'all' | 'account' | 'security'>('all');
  const respond = useMutation({
    mutationFn: (p: { id: string; r: 'it_was_me' | 'secure_account' }) =>
      api.alerts.respond(p.id, p.r),
    onSuccess: (_d, p) => {
      qc.invalidateQueries({ queryKey: keys.alerts });
      if (p.r === 'secure_account') router.push('/credit/security');
    },
  });
  const read = useMutation({
    mutationFn: api.alerts.read,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.alerts }),
  });
  const list = (alerts.data ?? []).filter((a) => tab === 'all' || a.category === tab);
  const action = list.filter((a) => a.actionNeeded);
  const today = list.filter(
    (a) => !a.actionNeeded && Date.now() - Date.parse(a.createdAt) < 86_400_000,
  );
  const earlier = list.filter(
    (a) => !a.actionNeeded && Date.now() - Date.parse(a.createdAt) >= 86_400_000,
  );
  const icon = (k: string) =>
    k === 'connection'
      ? ShieldAlert
      : k === 'sign_in' || k === 'new_device'
        ? Lock
        : k === 'consent'
          ? CheckCircle2
          : ClipboardCheck;
  const rows = (xs: typeof list) => (
    <View style={{ gap: 10 }}>
      {xs.map((a) => (
        <Pressable
          key={a.id}
          onPress={() => a.unread && read.mutate(a.id)}
          accessibilityRole="button"
        >
          <Card style={{ flexDirection: 'row', gap: 12 }}>
            <IconCircle Icon={icon(a.kind)} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text weight="600">{a.title}</Text>
              <Text variant="small" color="textSecondary">
                {a.body}
              </Text>
              <Text variant="small" color="textMuted">
                {relativeTime(a.createdAt)}
              </Text>
            </View>
            {a.unread && (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: t.color.brandAccent,
                  marginTop: 6,
                }}
              />
            )}
          </Card>
        </Pressable>
      ))}
    </View>
  );
  return (
    <DetailScreen onBack={back}>
      <View>
        <Text variant="heading2">Alerts</Text>
        <Text variant="small" color="textMuted">
          Verification, data and security updates
        </Text>
      </View>
      <Segmented
        options={[
          { value: 'all', label: 'All' },
          { value: 'account', label: 'Account' },
          { value: 'security', label: 'Security' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {alerts.isPending ? (
        <SkeletonList />
      ) : list.length === 0 ? (
        <EmptyState
          Icon={Bell}
          title="No alerts"
          body="Updates about verification, your data and security will appear here."
        />
      ) : (
        <>
          {action.map((a) => (
            <Card key={a.id} style={{ gap: 8, borderColor: t.color.statusDanger + '66' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="caption" color="statusDanger" uppercase weight="600">
                  Security
                </Text>
                <Pill label="Action needed" tone="danger" />
              </View>
              <Text weight="600">{a.title}</Text>
              <Text variant="small" color="textSecondary">
                {a.body}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  variant="outline"
                  fullWidth={false}
                  label="Yes, it was me"
                  onPress={() => respond.mutate({ id: a.id, r: 'it_was_me' })}
                />
                <Button
                  variant="danger"
                  fullWidth={false}
                  label="Secure account"
                  onPress={() => respond.mutate({ id: a.id, r: 'secure_account' })}
                />
              </View>
            </Card>
          ))}
          {today.length > 0 && <SectionTitle>Today</SectionTitle>}
          {rows(today)}
          {earlier.length > 0 && <SectionTitle>Earlier</SectionTitle>}
          {rows(earlier)}
        </>
      )}
    </DetailScreen>
  );
}

/** C11 Insights · C11-a low data */
export function InsightsScreen() {
  const t = useTheme();
  const latest = useLatestAnalysis();
  const a = latest.data;
  if (latest.isError || latest.data === null || (a && a.confidence === 'low')) {
    return (
      <DetailScreen
        title="Financial insights"
        onBack={back}
        footer={
          <Button label="Connect another account" onPress={() => router.push('/credit/connect')} />
        }
      >
        <EmptyState
          Icon={TrendingUp}
          title="We need more history"
          body="Connect another account or add older statements to see income and spending patterns."
        >
          <Banner tone="info">Insights appear once there are at least 3 months of data.</Banner>
        </EmptyState>
      </DetailScreen>
    );
  }
  const cards = a
    ? [
        {
          label: 'Income pattern',
          basis: 'verified_fact' as const,
          title: 'Income looks steady over 6 months',
          topic: 'income',
        },
        {
          label: 'Recurring expenses',
          basis: 'ai_inference' as const,
          title: 'Rent, utilities and a loan repayment',
          topic: 'obligations',
        },
        {
          label: 'Estimated disposable income',
          basis: 'ai_inference' as const,
          title: 'A healthy margin after regular costs',
          topic: 'cashflow',
        },
        {
          label: 'Unusual activity',
          basis: 'verified_fact' as const,
          title: 'We flag large or irregular changes so you can review them.',
          topic: 'unusual',
        },
      ]
    : [];
  return (
    <DetailScreen title="Financial insights" onBack={back}>
      {!a ? (
        <SkeletonList />
      ) : (
        cards.map((c) => (
          <Card key={c.label} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="small" color="textMuted">
                {c.label}
              </Text>
              <BasisPill basis={c.basis} />
            </View>
            <Text weight="600">{c.title}</Text>
            <View
              style={{ height: 4, borderRadius: 2, backgroundColor: t.color.brandAccentSubtle }}
            />
            <Pressable
              onPress={() =>
                router.push({ pathname: '/credit/breakdown/[topic]', params: { topic: c.topic } })
              }
            >
              <Text variant="small" weight="600" color="brandAccent">
                See the evidence ›
              </Text>
            </Pressable>
          </Card>
        ))
      )}
    </DetailScreen>
  );
}
