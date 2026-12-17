import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Bell,
  FileText,
  Link2,
  Lock,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react-native';
import { MAX_LINKED_BANKS, type DataSource, type Provider } from '@trustlayer/types';
import {
  api,
  ApiRequestError,
  errorMessage,
  relativeTime,
  shortDate,
  useMutation,
  useQuery,
  useQueryClient,
} from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  ConfirmSheet,
  DetailScreen,
  EmptyState,
  IconButton,
  IconCircle,
  KeyValue,
  ListGroup,
  Outcome,
  Pill,
  Row,
  Screen,
  SkeletonList,
  StepProgress,
  StepStatus,
  TabHeader,
  Text,
  TextField,
  useTheme,
  Working,
} from '@trustlayer/ui-native';
import { useAlerts, useDocuments, useRecords, useSources, keys } from './hooks';
import { providerIcon, sourceIcon, statusPill } from './shared';

const back = () => router.back();

/** C3 Data · C3-a loading · C3-b nothing connected */
export function DataScreen() {
  const t = useTheme();
  const sources = useSources();
  const docs = useDocuments();
  const records = useRecords();
  const alerts = useAlerts();
  const connected = sources.data?.filter((s) => s.status !== 'not_connected') ?? [];
  const none = sources.data && connected.length === 0 && (docs.data?.length ?? 0) === 0;

  return (
    <Screen>
      <TabHeader
        title="Data"
        subtitle="Banks, statements and your own records"
        actions={
          <>
            <IconButton
              Icon={Bell}
              label="Alerts"
              dot={alerts.data?.some((a) => a.unread)}
              onPress={() => router.push('/credit/alerts')}
            />
            <IconButton
              Icon={Plus}
              label="Add data"
              onPress={() => router.push('/credit/add-data')}
            />
          </>
        }
      />
      {sources.isPending ? (
        <SkeletonList />
      ) : none ? (
        <EmptyState
          Icon={FileText}
          title="No data yet"
          body="Connect a bank account or mobile money, or upload invoices and receipts. The AI turns them into your summary and analysis."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {sources.data?.map((s) => (
            <SourceCard key={s.id} source={s} />
          ))}
          <Pressable onPress={() => router.push('/credit/documents')} accessibilityRole="button">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconCircle Icon={FileText} />
              <View style={{ flex: 1 }}>
                <Text weight="600">Invoices and receipts</Text>
                <Text
                  variant="small"
                  color="textMuted"
                >{`${docs.data?.length ?? 0} documents added`}</Text>
              </View>
              <Pill label="Read by AI" tone="info" />
            </Card>
          </Pressable>
          <Pressable onPress={() => router.push('/credit/records')} accessibilityRole="button">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconCircle Icon={PencilLine} />
              <View style={{ flex: 1 }}>
                <Text weight="600">Your own records</Text>
                <Text variant="small" color="textMuted">
                  {`${records.data?.length ?? 0} records added by you`}
                </Text>
              </View>
              <Pill label="Self-reported" tone="neutral" />
            </Card>
          </Pressable>
          <Banner tone="info">
            Everything is read-only or yours to remove. You can delete a document or disconnect an
            account at any time.
          </Banner>
        </View>
      )}
      <Button label="Add data" onPress={() => router.push('/credit/add-data')} />
      <View style={{ height: 1, backgroundColor: t.color.backgroundPrimary }} />
    </Screen>
  );
}

function SourceCard({ source: s }: { source: DataSource }) {
  const t = useTheme();
  const pill = statusPill[s.status];
  const warn = s.status === 'reconnect';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        s.status === 'not_connected'
          ? router.push('/credit/connect')
          : router.push({ pathname: '/credit/sources/[id]', params: { id: s.id } })
      }
    >
      <Card
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: warn ? t.color.statusWarningBg : t.color.surfacePrimary,
          borderColor: warn ? t.color.statusWarning + '55' : t.color.borderSubtle,
        }}
      >
        <IconCircle Icon={sourceIcon[s.kind]} />
        <View style={{ flex: 1 }}>
          <Text weight="600">{s.title}</Text>
          <Text variant="small" color={warn ? 'statusWarning' : 'textMuted'}>
            {s.status === 'fresh'
              ? `Refreshed ${relativeTime(s.refreshedAt).toLowerCase()}`
              : s.detail}
          </Text>
        </View>
        <Pill label={pill.label} tone={pill.tone} />
      </Card>
    </Pressable>
  );
}

/** C3-k Add data */
export function AddDataScreen() {
  const options = [
    {
      Icon: Link2,
      title: 'Connect an account',
      body: 'Bank or mobile money. Read-only and kept up to date for you.',
      tag: 'Live data',
      to: '/credit/connect',
    },
    {
      Icon: FileText,
      title: 'Upload invoices and receipts',
      body: 'Photos or PDFs. The AI reads the amounts, dates and who paid.',
      tag: 'Read by AI',
      to: '/credit/upload',
    },
    {
      Icon: Upload,
      title: 'Upload statements and spreadsheets',
      body: 'PDF statements, CSV files or Excel workbooks, if you cannot connect.',
      tag: null,
      to: '/credit/upload?type=bank_statement',
    },
    {
      Icon: PencilLine,
      title: 'Add records yourself',
      body: 'Mostly cash? Log sales, expenses and money people owe you.',
      tag: 'Added by you',
      to: '/credit/records',
    },
  ];
  return (
    <DetailScreen title="Add data" onBack={back}>
      <Text variant="heading2">What would you like to add?</Text>
      <Text color="textSecondary">
        The more the AI can read, the clearer your picture. You choose what to add.
      </Text>
      {options.map((o) => (
        <Pressable
          key={o.title}
          accessibilityRole="button"
          onPress={() => router.push(o.to as never)}
        >
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <IconCircle Icon={o.Icon} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text weight="600">{o.title}</Text>
                <Text variant="small" color="textMuted">
                  {o.body}
                </Text>
              </View>
            </View>
            {o.tag && <Pill label={o.tag} tone="info" />}
          </Card>
        </Pressable>
      ))}
      <Banner tone="info">You can remove anything you add, at any time.</Banner>
    </DetailScreen>
  );
}

/** C3-c Connect: choose provider */
export function ChooseProviderScreen() {
  const [q, setQ] = useState('');
  const providers = useQuery({ queryKey: ['providers'], queryFn: api.data.providers });
  const list = useMemo(
    () =>
      providers.data?.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())) ?? [],
    [providers.data, q],
  );
  return (
    <DetailScreen title="Connect an account" onBack={back}>
      <StepProgress step={1} of={3} label="Choose provider" />
      <TextField
        label="Search"
        placeholder="Search your bank or provider"
        value={q}
        onChangeText={setQ}
        trailing={<Search size={16} color="#8793a0" />}
      />
      <Text variant="heading4">{q ? 'Results' : 'Popular'}</Text>
      {providers.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <ListGroup>
          {list.map((p) => (
            <Row
              key={p.id}
              left={<IconCircle Icon={providerIcon(p.kind)} size={36} />}
              title={p.name}
              detail={p.kind === 'bank' ? 'Bank account' : 'Mobile money'}
              onPress={() =>
                router.push({ pathname: '/credit/connect/authorise', params: { provider: p.id } })
              }
            />
          ))}
        </ListGroup>
      )}
      <Pressable onPress={() => router.replace('/credit/upload?type=bank_statement')}>
        <Banner tone="success">Cannot find your bank? Upload statements instead</Banner>
      </Pressable>
    </DetailScreen>
  );
}

function useProvider() {
  const { provider } = useLocalSearchParams<{ provider: string }>();
  const providers = useQuery({ queryKey: ['providers'], queryFn: api.data.providers });
  return providers.data?.find((p) => p.id === provider) ?? null;
}

function ReadUseSee({ what, why, who }: { what: string; why: string; who: string }) {
  return (
    <Card style={{ gap: 12 }}>
      {[
        ['What we read', what],
        ['Why', why],
        ['Who sees it', who],
      ].map(([h, b]) => (
        <View key={h} style={{ gap: 4 }}>
          <Text variant="caption" color="brandAccent" uppercase weight="600">
            {h}
          </Text>
          <Text color="textSecondary">{b}</Text>
        </View>
      ))}
    </Card>
  );
}

/** C3-d Connect: authorise */
export function AuthoriseConnectionScreen() {
  const p = useProvider();
  const [ok, setOk] = useState(false);
  if (!p) return null;
  return (
    <DetailScreen
      title="Connect an account"
      onBack={back}
      footer={
        <>
          <Button
            label="Authorise access"
            disabled={!ok}
            onPress={() =>
              router.replace({ pathname: '/credit/connect/progress', params: { provider: p.id } })
            }
          />
          <Button
            variant="outline"
            label="Cancel"
            onPress={() => router.dismissTo('/credit/data')}
          />
        </>
      }
    >
      <StepProgress step={2} of={3} label="Authorise" />
      <Row
        left={<IconCircle Icon={providerIcon(p.kind)} size={36} />}
        title={p.name}
        detail={p.kind === 'bank' ? 'Bank account' : 'Mobile money'}
        chevron={false}
      />
      <ReadUseSee
        what="Account balance and transaction history for the period you choose."
        why="To work out income, spending and affordability for your assessment."
        who="Only you, unless you approve sharing with a lender."
      />
      <Checkbox
        checked={ok}
        onChange={setOk}
        label="I understand this is read-only and I can disconnect at any time."
      />
    </DetailScreen>
  );
}

/** C3-e Connecting → C3-f Connected / C3-g Failed */
export function ConnectingScreen() {
  const p = useProvider();
  const qc = useQueryClient();
  const [stage, setStage] = useState(0);
  const connect = useMutation({
    mutationFn: (provider: Provider) => api.data.connect(provider.id),
    onSuccess: (src) => {
      qc.invalidateQueries({ queryKey: keys.sources });
      qc.invalidateQueries({ queryKey: ['summary'] });
      qc.invalidateQueries({ queryKey: keys.alerts });
      router.replace({
        pathname: '/credit/connect/done',
        params: { source: src.id, name: p?.name ?? '' },
      });
    },
    onError: (e) =>
      router.replace({
        pathname: '/credit/connect/failed',
        params: { provider: p?.id ?? '', message: errorMessage(e) },
      }),
  });
  useEffect(() => {
    if (!p) return;
    const a = setTimeout(() => setStage(1), 700);
    const b = setTimeout(() => setStage(2), 1400);
    const c = setTimeout(() => connect.mutate(p), 1800);
    return () => [a, b, c].forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);
  if (!p) return null;
  const st = (i: number) =>
    (stage > i ? 'done' : stage === i ? 'active' : 'waiting') as 'done' | 'active' | 'waiting';
  return (
    <DetailScreen>
      <StepProgress step={3} of={3} label="Connecting" />
      <Working
        title={`Connecting to ${p.name}`}
        body="This takes a moment. You can leave this screen."
      />
      <ListGroup>
        <StepStatus label="Signing in securely" state={st(0)} />
        <StepStatus label="Reading your statements" state={st(1)} />
        <StepStatus label="Checking data quality" state={st(2)} />
      </ListGroup>
    </DetailScreen>
  );
}

export function ConnectedScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const sources = useSources();
  const n = (sources.data?.filter((s) => s.status !== 'not_connected').length ?? 1) + 1;
  return (
    <DetailScreen
      footer={
        <>
          <Button label="Done" onPress={() => router.dismissTo('/credit/data')} />
          <Button
            variant="outline"
            label="Analyse my finances"
            onPress={() => router.replace('/credit/analyse')}
          />
        </>
      }
    >
      <Outcome
        Icon={ShieldCheck}
        title={`${name} connected`}
        body={`We refreshed your data just now. Your profile is ${Math.min(100, n * 20)}% complete.`}
      />
      <ListGroup>
        <Row
          left={<IconCircle Icon={Link2} size={34} />}
          title="Source"
          detail={`${name} · read-only`}
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={RefreshCw} size={34} />}
          title="Data refreshed"
          detail="Just now"
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={Lock} size={34} />}
          title="Access"
          detail="You can disconnect any time"
          chevron={false}
        />
      </ListGroup>
    </DetailScreen>
  );
}

export function ConnectionFailedScreen() {
  const { provider, message } = useLocalSearchParams<{ provider: string; message: string }>();
  return (
    <DetailScreen
      footer={
        <>
          <Button
            label="Try again"
            onPress={() =>
              router.replace({ pathname: '/credit/connect/progress', params: { provider } })
            }
          />
          <Button
            variant="outline"
            label="Choose another provider"
            onPress={() => router.replace('/credit/connect')}
          />
        </>
      }
    >
      <Outcome
        Icon={ShieldAlert}
        tone="danger"
        title="We could not connect"
        body={`${message} Please try again, or choose another provider.`}
      />
      <Banner tone="warning">{`Reference CN-${String(Date.now()).slice(-4)} · If this keeps happening, contact support.`}</Banner>
    </DetailScreen>
  );
}

/** CS2 Account detail · C3-h / CS2-a Disconnect confirmation */
export function SourceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const sources = useSources();
  const s = sources.data?.find((x) => x.id === id);
  const [ask, setAsk] = useState(false);
  const disconnect = useMutation({
    mutationFn: () => api.data.disconnect(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.sources });
      qc.invalidateQueries({ queryKey: ['summary'] });
      setAsk(false);
      router.back();
    },
  });
  if (!s) return null;
  const pill = statusPill[s.status];
  return (
    <DetailScreen
      title={s.title}
      onBack={back}
      footer={
        <>
          {s.status === 'reconnect' && (
            <Button label="Reconnect" onPress={() => router.push('/credit/connect')} />
          )}
          <Button variant="outline" label="Disconnect" onPress={() => setAsk(true)} />
        </>
      }
    >
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle Icon={sourceIcon[s.kind]} size={44} />
        <View style={{ flex: 1 }}>
          <Text variant="heading4">{s.provider ?? s.title}</Text>
          <Text variant="small" color="textMuted">
            {s.title} · read-only
          </Text>
        </View>
        <Pill label={pill.label} tone={pill.tone} />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <KeyValue label="Period" value={s.period ?? '—'} />
        <KeyValue label="Transactions used" value={String(s.transactions)} />
        <KeyValue
          label="Last updated"
          value={
            s.refreshedAt ? `${relativeTime(s.refreshedAt)} · ${shortDate(s.refreshedAt)}` : '—'
          }
        />
        <KeyValue label="Who sees it" value="Only you" />
      </Card>
      {s.status === 'reconnect' && (
        <Banner tone="warning">
          The connection expired. Reconnect so your summary includes recent activity.
        </Banner>
      )}
      {disconnect.isError && <Banner tone="danger">{errorMessage(disconnect.error)}</Banner>}
      <ConfirmSheet
        visible={ask}
        Icon={Link2}
        title={`Disconnect ${s.title}?`}
        body="We will stop reading new data from this source. Past analyses stay as they are."
        onClose={() => setAsk(false)}
      >
        <Button
          variant="danger"
          label="Disconnect"
          loading={disconnect.isPending}
          onPress={() => disconnect.mutate()}
        />
        <Button variant="outline" label="Keep connected" onPress={() => setAsk(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** CS1 Connected accounts (from Profile) */
export function ConnectedAccountsScreen() {
  const t = useTheme();
  const sources = useSources();
  const banks = (sources.data ?? []).filter(
    (s) => s.kind === 'bank' && s.status !== 'not_connected',
  );
  const full = banks.length >= MAX_LINKED_BANKS;
  return (
    <DetailScreen
      title="Connected accounts"
      onBack={back}
      footer={
        full ? (
          <Button
            label="Upload a statement instead"
            onPress={() => router.push('/credit/upload?type=bank_statement')}
          />
        ) : (
          <Button label="Link a bank account" onPress={() => router.push('/credit/connect')} />
        )
      }
    >
      <Card style={{ gap: 10 }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Text variant="bodyLarge" weight="600">
            Bank accounts
          </Text>
          <Text variant="identifier" color="brandAccent">
            {banks.length} of {MAX_LINKED_BANKS} linked
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {Array.from({ length: MAX_LINKED_BANKS }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                backgroundColor: i < banks.length ? t.color.chart1 : t.color.borderSubtle,
              }}
            />
          ))}
        </View>
      </Card>
      {sources.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <ListGroup>
          {sources.data!.map((s) => (
            <Row
              key={s.id}
              left={<IconCircle Icon={sourceIcon[s.kind]} size={36} />}
              title={s.provider ?? s.title}
              detail={s.status === 'not_connected' ? 'Not connected' : `${s.title} · ${s.detail}`}
              right={
                <Pill
                  label={s.status === 'reconnect' ? 'Reconnect' : statusPill[s.status].label}
                  tone={statusPill[s.status].tone}
                />
              }
              onPress={() =>
                s.status === 'not_connected'
                  ? router.push('/credit/connect')
                  : router.push({ pathname: '/credit/sources/[id]', params: { id: s.id } })
              }
            />
          ))}
        </ListGroup>
      )}
      {full && (
        <Banner tone="warning">
          You can link up to 5 banks. Remove one to add another. Statements, spreadsheets and your
          own records have no limit.
        </Banner>
      )}
      <Text variant="small" color="textMuted">
        Connections are read-only. TrustLayer can never move money from them. Your BVN never opens
        an account for us: each bank asks for your permission.
      </Text>
    </DetailScreen>
  );
}
