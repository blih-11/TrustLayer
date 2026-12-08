import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react-native';
import { consentLabels, type ConsentPurpose } from '@trustlayer/types';
import { api, errorMessage } from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Banner,
  Button,
  Card,
  Checkbox,
  IconBadge,
  ListGroup,
  Logo,
  Pill,
  Text,
  ToggleRow,
  useTheme,
} from '@trustlayer/ui-native';
import { stepFor } from './steps';

const sharePurposes: ConsentPurpose[] = [
  'identity',
  'bank_transactions',
  'mobile_money',
  'credit_bureau',
];

/** I3 Choose what you share (permissions come before the identity check) */
export function PermissionsScreen() {
  const qc = useQueryClient();
  const consents = useQuery({ queryKey: ['consents'], queryFn: api.consents.list });
  const [draft, setDraft] = useState<Partial<Record<ConsentPurpose, boolean>>>({});
  const value = (p: ConsentPurpose) =>
    draft[p] ?? consents.data?.find((c) => c.purpose === p)?.granted ?? p === 'identity';

  const save = useMutation({
    mutationFn: async () => {
      for (const p of sharePurposes) {
        const current = consents.data?.find((c) => c.purpose === p)?.granted;
        if (draft[p] !== undefined && draft[p] !== current) await api.consents.update(p, draft[p]!);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['consents'] });
      router.push('/onboarding/credit/connect');
    },
  });

  return (
    <AuthScaffold
      onBack={() => router.back()}
      step={stepFor('credit', 'share')}
      title="Choose what you share"
      subtitle="Turn sources on or off. You can change this at any time."
      footer={
        <Button
          variant="primary"
          label="Save permissions"
          loading={save.isPending}
          onPress={() => save.mutate()}
        />
      }
    >
      {consents.isError && <Banner tone="danger">{errorMessage(consents.error)}</Banner>}
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <ListGroup>
        {sharePurposes.map((p) => (
          <ToggleRow
            key={p}
            title={consentLabels[p].title}
            detail={consentLabels[p].detail}
            value={value(p)}
            disabled={p === 'identity'}
            onChange={(v) => setDraft((d) => ({ ...d, [p]: v }))}
          />
        ))}
      </ListGroup>
      <Card style={{ gap: 6, backgroundColor: undefined }}>
        <Text variant="caption" color="textMuted" uppercase>
          How it is used
        </Text>
        <Text variant="small" color="textSecondary">
          To build your financial profile and, when you ask, an assessment. Lenders only see
          information after you separately approve their request.
        </Text>
      </Card>
    </AuthScaffold>
  );
}

type Source = { key: string; title: string; purpose: ConsentPurpose };
const sources: Source[] = [
  { key: 'bank', title: 'Bank statements', purpose: 'bank_transactions' },
  { key: 'momo', title: 'Mobile money', purpose: 'mobile_money' },
  { key: 'bureau', title: 'Credit bureau', purpose: 'credit_bureau' },
];

/** Data completeness card used on I4 and I5. */
function Completeness({ connected }: { connected: Record<string, boolean> }) {
  const t = useTheme();
  const rows = [
    { label: 'Identity', on: true },
    { label: 'Bank statements', on: connected.bank },
    { label: 'Mobile money', on: connected.momo },
    { label: 'Credit bureau', on: connected.bureau },
    { label: 'Business records', on: false },
  ];
  const n = rows.filter((r) => r.on).length;
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text weight="600">Data completeness</Text>
        <Text variant="identifier" color="textMuted">
          {n} of {rows.length} sources
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {rows.map((r, i) => (
          <View
            key={r.label}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: i < n ? t.color.brandAccent : t.color.borderSubtle,
            }}
          />
        ))}
      </View>
      {rows.map((r) => (
        <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: r.on ? t.color.brandAccent : t.color.textDisabled,
            }}
          />
          <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
            {r.label}
          </Text>
          <Text
            variant="small"
            weight={r.on ? '600' : '400'}
            color={r.on ? 'statusSuccess' : 'textMuted'}
          >
            {r.on ? 'Connected' : 'Not connected'}
          </Text>
        </View>
      ))}
    </Card>
  );
}

/** I4 Connect your accounts */
export function ConnectAccountsScreen() {
  const consents = useQuery({ queryKey: ['consents'], queryFn: api.consents.list });
  const allowed = (p: ConsentPurpose) =>
    consents.data?.find((c) => c.purpose === p)?.granted ?? false;
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [connected, setConnected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);

  // Real connections (Mono and others) arrive with the Data screens; this step simulates them.
  const connect = async (s: Source) => {
    setBusy(s.key);
    await new Promise((r) => setTimeout(r, 900));
    setConnected((c) => ({ ...c, [s.key]: true }));
    setBusy(null);
  };

  return (
    <AuthScaffold
      onBack={() => router.back()}
      step={stepFor('credit', 'connect')}
      title="Connect your accounts"
      subtitle="More connected sources give a fuller, more accurate profile."
      footer={
        <>
          <Button
            variant="primary"
            label="Finish"
            onPress={async () => {
              const done = { ...connected };
              for (const s of sources)
                if (selected[s.key] && !done[s.key]) {
                  await connect(s);
                  done[s.key] = true;
                }
              const keys = Object.keys(done).filter((k) => done[k]);
              router.push({
                pathname: '/onboarding/credit/ready',
                params: { connected: keys.join(',') },
              });
            }}
          />
          <Button
            variant="ghost"
            label="Skip for now"
            onPress={() => router.push('/onboarding/credit/ready')}
          />
        </>
      }
    >
      <ListGroup>
        {sources.map((s) => {
          const ok = allowed(s.purpose);
          return (
            <Pressable
              key={s.key}
              disabled={!ok || connected[s.key]}
              onPress={() => setSelected((x) => ({ ...x, [s.key]: !x[s.key] }))}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 }}
            >
              <View style={{ flex: 1, opacity: ok ? 1 : 0.5 }}>
                <Checkbox
                  checked={Boolean(selected[s.key] || connected[s.key])}
                  onChange={(v) => setSelected((x) => ({ ...x, [s.key]: v }))}
                  label={s.title}
                />
              </View>
              {busy === s.key ? (
                <ActivityIndicator />
              ) : (
                <Pill
                  label={
                    connected[s.key] ? 'Connected' : ok ? 'Not connected' : 'Off in permissions'
                  }
                  tone={connected[s.key] ? 'success' : 'neutral'}
                />
              )}
            </Pressable>
          );
        })}
      </ListGroup>
      <Completeness connected={connected} />
    </AuthScaffold>
  );
}

/** I5 Financial identity ready */
export function IdentityReadyScreen() {
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ connected?: string }>();
  const connected = Object.fromEntries(
    (params.connected ?? '')
      .split(',')
      .filter(Boolean)
      .map((k) => [k, true]),
  );
  const enroll = useMutation({
    mutationFn: () => api.me.enroll('credit'),
    onSuccess: (data) => qc.setQueryData(['enrollments'], data),
  });
  const finish = async (to: string) => {
    await enroll.mutateAsync();
    router.replace(to as never);
  };
  return (
    <AuthScaffold
      footer={
        <>
          <Button
            variant="primary"
            label="Go to dashboard"
            loading={enroll.isPending}
            onPress={() => finish('/credit')}
          />
          <Button
            variant="ghost"
            label="Verify identity first"
            onPress={() => finish('/identity')}
          />
        </>
      }
    >
      <Logo />
      <IconBadge Icon={CheckCircle2} tone="success" />
      <Text variant="heading2">Your financial identity is ready</Text>
      <Text color="textSecondary">You can request an assessment whenever you are ready.</Text>
      {enroll.isError && <Banner tone="danger">{errorMessage(enroll.error)}</Banner>}
      <Completeness connected={connected} />
      <Card style={{ gap: 8 }}>
        <Text variant="caption" color="textMuted" uppercase>
          Next
        </Text>
        <Text variant="small" color="textSecondary">
          ○ Verify your NIN and BVN to unlock analysis
        </Text>
        <Text variant="small" color="textSecondary">
          ○ Connect more sources to improve completeness
        </Text>
      </Card>
    </AuthScaffold>
  );
}
