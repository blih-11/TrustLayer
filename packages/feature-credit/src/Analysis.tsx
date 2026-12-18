import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Check,
  ClipboardCheck,
  FileText,
  Lock,
  Repeat,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react-native';
import { create } from 'zustand';
import type { Analysis } from '@trustlayer/types';
import {
  api,
  errorMessage,
  naira,
  shortDate,
  signedNaira,
  useMutation,
  useQueryClient,
} from '@trustlayer/mobile-core';
import { useIdentity } from '@trustlayer/feature-account';
import {
  Banner,
  BarChart,
  Button,
  Card,
  Checkbox,
  DetailScreen,
  Donut,
  EmptyState,
  HeroCard,
  IconButton,
  IconCircle,
  ListGroup,
  Outcome,
  Pill,
  ProgressBar,
  RadioOption,
  Row,
  Screen,
  SectionTitle,
  SkeletonList,
  StackedBar,
  StepProgress,
  StepStatus,
  TabHeader,
  Text,
  useTheme,
  Working,
} from '@trustlayer/ui-native';
import {
  keys,
  useAlerts,
  useAnalyses,
  useDocuments,
  useLatestAnalysis,
  useProfileView,
  useSources,
} from './hooks';
import { NeedsAnswerRow } from './Understand';
import { AiNote, chartColors, Dot, sourceIcon, StatCard, statusPill } from './shared';

const back = () => router.back();
const bandTone = {
  steady: 'success',
  mixed: 'warning',
  strained: 'danger',
  insufficient: 'warning',
} as const;

/** C4 Analysis · C4-a none · C4-b in progress · C4-c locked */
export function AnalysisScreen() {
  const t = useTheme();
  const latest = useLatestAnalysis(useProfileView((x) => x.profile));
  const history = useAnalyses();
  const identity = useIdentity();
  const alerts = useAlerts();
  const a = latest.data;
  const locked = identity.data && identity.data.access !== 'full';
  const running = a?.status === 'in_progress';
  const go = (topic: string) =>
    router.push({ pathname: '/credit/breakdown/[topic]', params: { topic } });

  return (
    <Screen>
      <TabHeader
        title="Analysis"
        subtitle="How the AI reads your finances"
        actions={
          <IconButton
            Icon={Bell}
            label="Alerts"
            dot={alerts.data?.some((x) => x.unread)}
            onPress={() => router.push('/credit/alerts')}
          />
        }
      />
      {latest.isPending ? (
        <SkeletonList />
      ) : locked ? (
        <EmptyState
          Icon={Lock}
          title="Verify your identity to run an analysis"
          body="Analysis needs your NIN and BVN so we know it is really you. It takes about 3 minutes."
        >
          <Banner tone="info">Your documents and accounts are already saved.</Banner>
        </EmptyState>
      ) : !a ? (
        <EmptyState
          Icon={BarChart3}
          title="No analysis yet"
          body="Add an account or upload invoices and receipts, then run your first analysis to see a full breakdown."
        >
          <Banner tone="info">Your summary on Home fills in as soon as you add data.</Banner>
        </EmptyState>
      ) : running ? (
        <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <IconCircle Icon={BarChart3} />
              <View style={{ flex: 1 }}>
                <Text weight="600">Analysing your finances</Text>
                <Text variant="small" color="textMuted">
                  {a.sourcesLabel}
                </Text>
              </View>
              <Pill label="In progress" tone="info" />
            </View>
            <ProgressBar value={0.45} />
            <Text variant="small" color="textMuted">
              You can leave this screen. We will tell you when it is ready.
            </Text>
          </Card>
          <SectionTitle>Previous analysis</SectionTitle>
          <ListGroup>
            {history.data
              ?.filter((h) => h.status === 'completed')
              .map((h) => (
                <Row
                  key={h.id}
                  left={<IconCircle Icon={ClipboardCheck} size={36} />}
                  title={shortDate(h.createdAt)}
                  detail={h.headline}
                  right={<Pill label="Completed" tone="success" />}
                  onPress={() =>
                    router.push({ pathname: '/credit/result/[id]', params: { id: h.id } })
                  }
                />
              ))}
          </ListGroup>
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/credit/result/[id]', params: { id: a.id } })}
          >
            <HeroCard>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="caption" uppercase style={{ color: 'rgba(255,255,255,0.75)' }}>
                  {`Latest analysis · ${new Date(a.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
                </Text>
                <Pill label="AI inference" tone="info" />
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
                  padding: 10,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  flexDirection: 'row',
                  gap: 6,
                }}
              >
                <Text
                  variant="small"
                  weight="600"
                  style={{ color: '#fff' }}
                >{`Confidence: ${cap(a.confidence)}`}</Text>
                <Text variant="small" style={{ color: 'rgba(255,255,255,0.7)' }}>
                  {a.sourcesLabel}
                </Text>
              </View>
            </HeroCard>
          </Pressable>
          {a.status === 'data_issue' && (
            <Banner tone="danger">
              The last run could not read one source. Fix it and analyse again.
            </Banner>
          )}
          <SectionTitle>Breakdown</SectionTitle>
          <ListGroup>
            <Row
              left={<IconCircle Icon={TrendingUp} size={36} />}
              title="Income"
              detail={`${naira(a.income.total)} this month`}
              right={<Pill label={a.income.label} tone="success" />}
              onPress={() => go('income')}
            />
            <Row
              left={<IconCircle Icon={Wallet} size={36} />}
              title="Spending"
              detail={`${naira(a.spending.total)} · ${a.spending.categories.length} categories`}
              right={<Pill label={a.spending.label} tone="success" />}
              onPress={() => go('spending')}
            />
            <Row
              left={<IconCircle Icon={ArrowLeftRight} size={36} />}
              title="Cash flow"
              detail={`${signedNaira(a.cashflow.net)} · ${a.consistency.monthsWithIncome} of ${a.consistency.of} months`}
              right={<Pill label={a.cashflow.label} tone="success" />}
              onPress={() => go('cashflow')}
            />
            <Row
              left={<IconCircle Icon={Repeat} size={36} />}
              title="Obligations"
              detail={`${naira(a.obligations.monthly)} a month · ${Math.round(a.obligations.shareOfIncome * 100)}%`}
              right={<Pill label="Moderate" tone="warning" />}
              onPress={() => go('obligations')}
            />
            <Row
              left={<IconCircle Icon={Check} size={36} />}
              title="Consistency"
              detail={`Income in ${a.consistency.monthsWithIncome} of ${a.consistency.of} months`}
              right={<Pill label={a.consistency.label} tone="success" />}
              onPress={() => go('consistency')}
            />
            <Row
              left={<IconCircle Icon={ShieldCheck} size={36} />}
              title="Unusual activity"
              detail={`Checked ${a.unusual.checked} transactions`}
              right={
                <Pill
                  label={a.unusual.items.some((i) => i.status === 'review') ? 'Review' : 'Clear'}
                  tone={a.unusual.items.some((i) => i.status === 'review') ? 'warning' : 'success'}
                />
              }
              onPress={() => go('unusual')}
            />
            <Row
              left={<IconCircle Icon={FileText} size={36} />}
              title="How the AI analysed this"
              detail="Method, data used and limits"
              onPress={() => go('method')}
            />
          </ListGroup>
        </>
      )}
      {!locked && !latest.isPending && (
        <Button
          label={a ? 'Analyse again' : 'Analyse my finances'}
          disabled={running}
          onPress={() => router.push('/credit/analyse')}
        />
      )}
      {locked && <Button label="Verify identity" onPress={() => router.push('/identity')} />}
      <View style={{ height: 1, backgroundColor: t.color.backgroundPrimary }} />
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const useAnalyse = create<{ ids: string[]; setIds: (ids: string[]) => void }>((set) => ({
  ids: [],
  setIds: (ids) => set({ ids }),
}));

/** C5 Request: choose data */
export function AnalyseChooseScreen() {
  const sources = useSources();
  const docs = useDocuments();
  const { ids, setIds } = useAnalyse();
  useEffect(() => {
    if (sources.data)
      setIds([
        ...sources.data.filter((s) => s.status !== 'not_connected').map((s) => s.id),
        'documents',
      ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources.data]);
  const toggle = (id: string) =>
    setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <DetailScreen
      title="Analyse my finances"
      onBack={back}
      footer={
        <Button
          label="Continue"
          disabled={ids.length === 0}
          onPress={() => router.push('/credit/analyse/authorise')}
        />
      }
    >
      <StepProgress step={1} of={3} label="Choose data" />
      <Text variant="heading2">What should we use?</Text>
      <Text color="textSecondary">
        Pick the data for this analysis. You can change this each time.
      </Text>
      {sources.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <ListGroup>
          {sources.data!.map((s) => {
            const off = s.status === 'not_connected';
            return (
              <View
                key={s.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}
              >
                <View style={{ opacity: off ? 0.4 : 1 }}>
                  <Checkbox
                    checked={ids.includes(s.id)}
                    onChange={() => !off && toggle(s.id)}
                    label=""
                  />
                </View>
                <IconCircle Icon={sourceIcon[s.kind]} size={34} />
                <View style={{ flex: 1 }}>
                  <Text weight="600">{s.title}</Text>
                  <Text
                    variant="small"
                    color={s.status === 'reconnect' ? 'statusWarning' : 'textMuted'}
                  >
                    {s.detail}
                  </Text>
                </View>
                <Pill label={statusPill[s.status].label} tone={statusPill[s.status].tone} />
              </View>
            );
          })}
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}
          >
            <Checkbox
              checked={ids.includes('documents')}
              onChange={() => toggle('documents')}
              label=""
            />
            <IconCircle Icon={FileText} size={34} />
            <View style={{ flex: 1 }}>
              <Text weight="600">Invoices and receipts</Text>
              <Text
                variant="small"
                color="textMuted"
              >{`${docs.data?.length ?? 0} documents you added`}</Text>
            </View>
            <Pill label="Read by AI" tone="info" />
          </View>
        </ListGroup>
      )}
      <Banner tone="info">More data gives a more confident analysis.</Banner>
    </DetailScreen>
  );
}

/** C5-1 Request: authorise */
export function AnalyseAuthoriseScreen() {
  const qc = useQueryClient();
  const sources = useSources();
  const { ids } = useAnalyse();
  const [ok, setOk] = useState(false);
  const start = useMutation({
    mutationFn: () => api.analyses.start(ids.filter((i) => i !== 'documents')),
    onSuccess: (a) => {
      qc.setQueryData(keys.latest(a.profile), a);
      qc.invalidateQueries({ queryKey: keys.analyses });
      router.replace(
        a.status === 'data_issue'
          ? '/credit/analyse/issue'
          : { pathname: '/credit/analyse/progress', params: { id: a.id } },
      );
    },
  });
  const chosen = sources.data?.filter((s) => ids.includes(s.id)) ?? [];
  return (
    <DetailScreen
      title="Analyse my finances"
      onBack={back}
      footer={
        <>
          <Button
            label="Authorise and run"
            disabled={!ok}
            loading={start.isPending}
            onPress={() => start.mutate()}
          />
          <Button variant="outline" label="Back" onPress={back} />
        </>
      }
    >
      <StepProgress step={2} of={3} label="Authorise" />
      <Text variant="heading2">Give your permission</Text>
      <Text color="textSecondary">We only use what you selected, for this assessment.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {chosen.map((s) => (
          <Pill key={s.id} label={s.title} tone="success" />
        ))}
        {ids.includes('documents') && <Pill label="Invoices and receipts" tone="success" />}
      </View>
      <Card style={{ gap: 12 }}>
        {[
          ['What we use', 'Transactions and balances from the sources you chose.'],
          ['Why', 'To produce an explainable assessment of your financial profile.'],
          ['Who sees it', 'Only you. Nothing is shared with a lender unless you approve it.'],
        ].map(([h, b]) => (
          <View key={h} style={{ gap: 4 }}>
            <Text variant="caption" color="brandAccent" uppercase weight="600">
              {h}
            </Text>
            <Text color="textSecondary">{b}</Text>
          </View>
        ))}
      </Card>
      {start.isError && <Banner tone="danger">{errorMessage(start.error)}</Banner>}
      <Checkbox
        checked={ok}
        onChange={setOk}
        label="I agree to this use of my data and understand I can withdraw permission at any time."
      />
    </DetailScreen>
  );
}

/** C5-a Request: analysing → C5-b complete */
export function AnalyseProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const latest = useLatestAnalysis(useProfileView((x) => x.profile));
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timers = [setTimeout(() => setStage(1), 1300), setTimeout(() => setStage(2), 2600)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const done = latest.data?.id === id && latest.data.status === 'completed';
  const st = (i: number) =>
    (done || stage > i ? 'done' : stage === i ? 'active' : 'waiting') as
      'done' | 'active' | 'waiting';
  if (done) {
    return (
      <DetailScreen
        footer={
          <>
            <Button
              label="View analysis"
              onPress={() => router.replace({ pathname: '/credit/result/[id]', params: { id } })}
            />
            <Button
              variant="outline"
              label="Back to analysis"
              onPress={() => router.dismissTo('/credit/analysis')}
            />
          </>
        }
      >
        <Outcome
          Icon={ShieldCheck}
          title="Your analysis is ready"
          body={`Based on the sources you chose, on ${shortDate(latest.data!.createdAt)}. Nothing is shared unless you approve it.`}
        />
      </DetailScreen>
    );
  }
  return (
    <DetailScreen
      title="Analyse my finances"
      onBack={back}
      footer={
        <Button
          variant="outline"
          label="Notify me when ready"
          onPress={() => router.dismissTo('/credit/analysis')}
        />
      }
    >
      <StepProgress step={3} of={3} label="Analysing" />
      <Working
        title="Analysing your data"
        body="This can take a moment. You can leave this screen and we will tell you when it is ready."
      />
      <ListGroup>
        <StepStatus label="Reading your transactions" state={st(0)} />
        <StepStatus label="Identifying income and obligations" state={st(1)} />
        <StepStatus label="Preparing your result" state={st(2)} />
      </ListGroup>
    </DetailScreen>
  );
}

/** C5-c Request: data issue */
export function AnalyseIssueScreen() {
  const [c, setC] = useState<'retry' | 'without' | 'reconnect'>('retry');
  return (
    <DetailScreen
      title="Analyse my finances"
      onBack={back}
      footer={
        <Button
          label="Continue"
          onPress={() => {
            if (c === 'reconnect') return router.replace('/credit/connect');
            if (c === 'without') return router.replace('/credit/analyse');
            router.replace('/credit/analyse/authorise');
          }}
        />
      }
    >
      <StepProgress step={3} of={3} label="Needs attention" />
      <Banner tone="danger">Bank statements could not be read.</Banner>
      <Text variant="heading4">What would you like to do?</Text>
      <ListGroup>
        <RadioOption
          title="Try again"
          detail="Read the statements again"
          selected={c === 'retry'}
          onPress={() => setC('retry')}
        />
        <RadioOption
          title="Continue without this source"
          detail="Result may have lower confidence"
          selected={c === 'without'}
          onPress={() => setC('without')}
        />
        <RadioOption
          title="Reconnect the account"
          detail="Sign in to your bank again"
          selected={c === 'reconnect'}
          onPress={() => setC('reconnect')}
        />
      </ListGroup>
      <Banner tone="info">Your other sources are not affected.</Banner>
    </DetailScreen>
  );
}

/** C4-1 … C4-7 breakdown screens */
export function BreakdownScreen() {
  const { topic } = useLocalSearchParams<{ topic: string }>();
  const latest = useLatestAnalysis(useProfileView((x) => x.profile));
  const a = latest.data;
  const titles: Record<string, string> = {
    income: 'Income',
    spending: 'Spending',
    cashflow: 'Cash flow',
    obligations: 'Obligations',
    consistency: 'Consistency',
    unusual: 'Unusual activity',
    method: 'How it was analysed',
  };
  return (
    <DetailScreen title={titles[topic] ?? 'Breakdown'} onBack={back}>
      {!a ? <SkeletonList /> : <Breakdown topic={topic} a={a} />}
    </DetailScreen>
  );
}

function Breakdown({ topic, a }: { topic: string; a: Analysis }) {
  const t = useTheme();
  const qc = useQueryClient();
  const colors = chartColors(t);
  const evidence = () =>
    router.push({ pathname: '/credit/result/[id]/evidence', params: { id: a.id } });
  const mark = useMutation({
    mutationFn: (p: { item: string; status: 'expected' | 'reported' }) =>
      api.analyses.markUnusual(a.id, p.item, p.status),
    onSuccess: (next) => qc.setQueryData(keys.latest(next.profile), next),
  });

  switch (topic) {
    case 'income':
      return (
        <>
          <NeedsAnswerRow profile={a.profile} />
          <StatCard
            label="This month"
            pill={a.income.label}
            value={naira(a.income.total)}
            sub={a.income.trend}
          />
          <Card style={{ gap: 10 }}>
            <Text variant="small" color="textSecondary">
              Last 6 months
            </Text>
            <BarChart data={a.income.months.map((m) => ({ label: m.label, values: [m.amount] }))} />
          </Card>
          <SectionTitle>Where it came from</SectionTitle>
          <Card style={{ gap: 12 }}>
            <StackedBar
              parts={a.income.sources.map((s, i) => ({ value: s.amount, color: colors[i]! }))}
            />
            {a.income.sources.map((s, i) => (
              <View key={s.label} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Dot color={colors[i]!} />
                <View style={{ flex: 1 }}>
                  <Text weight="600">{s.label}</Text>
                  <Text variant="small" color="textMuted">
                    {s.detail}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text variant="figure">{naira(s.amount)}</Text>
                  <Text variant="small" color="textMuted">{`${Math.round(s.share * 100)}%`}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      );
    case 'spending':
      return (
        <>
          <StatCard
            label="This month"
            pill={a.spending.label}
            value={naira(a.spending.total)}
            sub={a.spending.detail}
          />
          <Card>
            <Donut
              data={a.spending.categories.map((c, i) => ({
                label: c.label,
                value: c.amount,
                color: colors[i % colors.length]!,
              }))}
            />
          </Card>
          <SectionTitle>Categories</SectionTitle>
          <Card style={{ gap: 12 }}>
            {a.spending.categories.slice(0, 4).map((c, i) => (
              <View key={c.label} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="small" weight="600">
                    {c.label}
                  </Text>
                  <Text variant="figure">{naira(c.amount)}</Text>
                </View>
                <ProgressBar
                  value={c.share / (a.spending.categories[0]?.share || 1)}
                  color={colors[i % colors.length]}
                />
              </View>
            ))}
          </Card>
          <AiNote finding={a.spending.note} onEvidence={evidence} />
        </>
      );
    case 'cashflow':
      return (
        <>
          <StatCard
            label="Net this month"
            pill={a.cashflow.label}
            value={signedNaira(a.cashflow.net)}
            sub="Money in minus money out"
          />
          <Card style={{ gap: 10 }}>
            <Text variant="small" color="textSecondary">
              Money in and out
            </Text>
            <BarChart
              data={a.cashflow.months.map((m) => ({
                label: m.label,
                values: [m.moneyIn, m.moneyOut],
              }))}
            />
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Dot color={t.color.chart1} />
                <Text variant="small" color="textMuted">
                  Money in
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Dot color={t.color.statusDanger} />
                <Text variant="small" color="textMuted">
                  Money out
                </Text>
              </View>
            </View>
          </Card>
          <ListGroup>
            {[...a.cashflow.months]
              .reverse()
              .slice(0, 4)
              .map((m) => (
                <Row
                  key={m.label}
                  title={m.label}
                  chevron={false}
                  right={
                    <Text variant="figure" color="statusSuccess">
                      {signedNaira(m.moneyIn - m.moneyOut)}
                    </Text>
                  }
                />
              ))}
          </ListGroup>
          <AiNote finding={a.cashflow.note} onEvidence={evidence} />
        </>
      );
    case 'obligations':
      return (
        <>
          <StatCard
            label="Every month"
            pill={a.obligations.label}
            pillTone="warning"
            value={naira(a.obligations.monthly)}
            sub="Rent, loan repayment and utilities"
          >
            <ProgressBar
              value={a.obligations.shareOfIncome}
              color={t.color.statusWarning}
              height={8}
            />
          </StatCard>
          <SectionTitle>Regular commitments</SectionTitle>
          <ListGroup>
            {a.obligations.items.map((o) => (
              <Row
                key={o.label}
                left={<IconCircle Icon={Repeat} size={36} />}
                title={o.label}
                detail={o.detail}
                chevron={false}
                right={<Text variant="figure">{naira(o.amount)}</Text>}
              />
            ))}
          </ListGroup>
          <AiNote finding={a.obligations.note} onEvidence={evidence} />
        </>
      );
    case 'consistency':
      return (
        <>
          <StatCard
            label="Income arrived in"
            pill={a.consistency.label}
            value={`${a.consistency.monthsWithIncome} of ${a.consistency.of} months`}
            sub={a.consistency.variation}
          />
          <Card style={{ gap: 10 }}>
            <Text variant="small" color="textSecondary">
              When income arrived
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {a.income.months.map((m) => (
                <View key={m.label} style={{ alignItems: 'center', gap: 6 }}>
                  <IconCircle Icon={Check} size={32} />
                  <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
                    {m.label}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
          <ListGroup>
            {a.consistency.sources.map((s) => (
              <Row
                key={s.label}
                title={s.label}
                detail={s.detail}
                chevron={false}
                right={
                  <Pill label={s.pattern} tone={s.pattern === 'Regular' ? 'success' : 'warning'} />
                }
              />
            ))}
          </ListGroup>
          <AiNote finding={a.consistency.note} onEvidence={evidence} />
        </>
      );
    case 'unusual': {
      const open = a.unusual.items.filter((i) => i.status === 'review');
      return (
        <>
          <StatCard
            label={open.length ? 'Needs a look' : `Checked ${a.unusual.checked} transactions`}
            pill={open.length ? 'Review' : 'Clear'}
            pillTone={open.length ? 'warning' : 'success'}
            value={open.length ? `${open.length} item` : 'None found'}
            sub={open.length ? `Flagged from ${a.unusual.checked} transactions` : undefined}
          />
          {open.length ? (
            <>
              {open.map((i) => (
                <Card key={i.id} style={{ gap: 8, borderColor: t.color.statusWarning + '66' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text weight="600">{i.title}</Text>
                    <Text variant="figure">{signedNaira(i.amount)}</Text>
                  </View>
                  <Text variant="small" color="textMuted">
                    {i.detail}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      variant="outline"
                      fullWidth={false}
                      label="Mark as expected"
                      onPress={() => mark.mutate({ item: i.id, status: 'expected' })}
                    />
                    <Button
                      variant="outline"
                      fullWidth={false}
                      label="Report a problem"
                      onPress={() =>
                        router.push({
                          pathname: '/credit/review/new',
                          params: { analysis: a.id, topic: 'Unusual activity' },
                        })
                      }
                    />
                  </View>
                </Card>
              ))}
              <Banner tone="info">
                Marking this as expected does not hide it. It stays in your history.
              </Banner>
            </>
          ) : (
            <ListGroup>
              {[
                'Large one-off transfers',
                'Sudden changes in income',
                'Possible duplicate documents',
                'Activity at unusual times',
              ].map((x) => (
                <Row
                  key={x}
                  left={<IconCircle Icon={Check} size={32} />}
                  title={x}
                  detail="Nothing to review"
                  chevron={false}
                />
              ))}
            </ListGroup>
          )}
        </>
      );
    }
    default:
      return (
        <>
          <ListGroup>
            {[
              ['Read your data', a.sourcesLabel],
              ['Sorted every transaction', `${a.unusual.checked} transactions into categories`],
              ['Found income and patterns', 'Regularity, sources, timing'],
              ['Estimated commitments', 'Repeating payments and loans'],
              ['Checked for unusual activity', 'Large or irregular changes'],
            ].map(([h, b]) => (
              <Row
                key={h}
                left={<IconCircle Icon={Check} size={32} />}
                title={h!}
                detail={b}
                chevron={false}
              />
            ))}
          </ListGroup>
          <SectionTitle>Data used</SectionTitle>
          <ListGroup>
            {a.evidence.map((e) => (
              <Row
                key={e.sourceId}
                title={e.title}
                detail={e.updated}
                chevron={false}
                right={<Pill label={statusPill[e.status].label} tone={statusPill[e.status].tone} />}
              />
            ))}
          </ListGroup>
          <Card style={{ gap: 6 }}>
            <Text variant="caption" color="brandAccent" uppercase weight="600">
              How to read this
            </Text>
            <Text variant="small" color="textSecondary">
              Each finding is labelled a verified fact (read directly from your data) or an AI
              inference (the AI's interpretation). This is an analysis, not a lending decision. You
              can ask for a correction at any time.
            </Text>
            <Text variant="small" color="textMuted">{`Model ${a.modelVersion}`}</Text>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/credit/review/new', params: { analysis: a.id } })
              }
            >
              <Text variant="small" weight="600" color="brandAccent">
                Request a correction ›
              </Text>
            </Pressable>
          </Card>
        </>
      );
  }
}
