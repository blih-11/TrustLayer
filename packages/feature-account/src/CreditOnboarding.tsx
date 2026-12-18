import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Landmark,
  Link2,
  PencilLine,
  Plus,
  Sheet,
  Store,
  User,
} from 'lucide-react-native';
import { consentLabels, MAX_LINKED_BANKS, type ConsentPurpose } from '@trustlayer/types';
import { api, errorMessage } from '@trustlayer/mobile-core';
import { palette } from '@trustlayer/tokens';
import {
  AuthScaffold,
  Banner,
  Button,
  Card,
  ChoiceCard,
  IconBadge,
  IconCircle,
  ListGroup,
  Logo,
  Pill,
  Text,
  TextField,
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
      router.push('/onboarding/credit/profile');
    },
  });

  return (
    <AuthScaffold
      look="form"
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

type Kind = 'personal' | 'business' | 'both';
const kinds: Array<{ value: Kind; Icon: typeof User; title: string; detail: string }> = [
  {
    value: 'personal',
    Icon: User,
    title: 'Personal',
    detail: 'Salary, freelance pay, side income and your own spending.',
  },
  {
    value: 'business',
    Icon: Store,
    title: 'Business',
    detail: 'Sales, supplier payments and running costs for your business, registered or not.',
  },
  {
    value: 'both',
    Icon: Link2,
    title: 'Both, kept apart',
    detail: 'Two linked profiles. We never mix their money or their assessments.',
  },
];

/** I3b Who is this profile for? (personal, business or both) */
export function ProfileTypeScreen() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>('personal');
  const [business, setBusiness] = useState('');
  const save = useMutation({
    mutationFn: () =>
      api.financialProfiles.set({
        kinds: kind === 'both' ? ['personal', 'business'] : [kind],
        businessName: kind === 'personal' ? null : business.trim() || null,
      }),
    onSuccess: (data) => {
      qc.setQueryData(['financialProfiles'], data);
      router.push('/onboarding/credit/connect');
    },
  });
  return (
    <AuthScaffold
      look="form"
      onBack={() => router.back()}
      step={stepFor('credit', 'profile')}
      title="Who is this profile for?"
      subtitle="Pick how you earn. Personal and business money stay separate, and you can add the other one later."
      footer={<Button label="Continue" loading={save.isPending} onPress={() => save.mutate()} />}
    >
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <View style={{ gap: 12 }}>
        {kinds.map((k) => (
          <ChoiceCard
            key={k.value}
            Icon={k.Icon}
            title={k.title}
            detail={k.detail}
            selected={kind === k.value}
            onPress={() => setKind(k.value)}
          />
        ))}
      </View>
      {kind !== 'personal' && (
        <TextField
          label="Business name (optional)"
          placeholder="For example, Ada’s Kitchen"
          value={business}
          onChangeText={setBusiness}
          autoCapitalize="words"
        />
      )}
      <Card style={{ gap: 6 }}>
        <Text variant="caption" color="textMuted" uppercase weight="600">
          Why we keep them apart
        </Text>
        <Text variant="small" color="textSecondary">
          Business sales are not counted as personal income, and a transfer between your own
          accounts is never counted as earnings.
        </Text>
      </Card>
    </AuthScaffold>
  );
}

/** Data completeness card used on I5 (identity, banks, uploads, own records, business). */
function Completeness({ connected }: { connected: Record<string, boolean> }) {
  const t = useTheme();
  const rows = [
    { label: 'Identity', on: true },
    { label: 'Bank accounts', on: connected.bank },
    { label: 'Uploaded statements', on: connected.uploads },
    { label: 'Your own records', on: connected.records },
    { label: 'Business profile', on: connected.business },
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
            {r.on ? 'Added' : 'Not yet'}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const fileTypes = [
  { key: 'pdf', label: 'PDF', detail: 'Statement', Icon: FileText, mime: 'application/pdf' },
  { key: 'csv', label: 'CSV', detail: 'Spreadsheet', Icon: Sheet, mime: 'text/csv' },
  {
    key: 'xlsx',
    label: 'Excel',
    detail: 'Workbook',
    Icon: Sheet,
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
] as const;

/** I4 Add your financial records: banks (up to 5), uploads, and records you add yourself. */
export function ConnectAccountsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const sources = useQuery({ queryKey: ['sources'], queryFn: api.data.sources });
  const profiles = useQuery({
    queryKey: ['financialProfiles'],
    queryFn: api.financialProfiles.get,
  });
  const records = useQuery({ queryKey: ['records'], queryFn: api.records.list });
  const [uploaded, setUploaded] = useState(0);
  const banks = (sources.data ?? []).filter(
    (s) => s.kind === 'bank' && s.status !== 'not_connected',
  );
  const full = banks.length >= MAX_LINKED_BANKS;

  // Mono's own widget opens here in production; the mock links a sample bank.
  const link = useMutation({
    mutationFn: async () => {
      const list = await api.data.providers();
      const used = new Set(banks.map((b) => b.provider));
      const next = list.find(
        (p) => p.kind === 'bank' && !used.has(p.name) && p.name !== 'Sample Bank C',
      );
      if (!next) throw new Error('No more sample banks to link');
      return api.data.connect(next.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sources'] }),
  });

  const upload = useMutation({
    mutationFn: async (mime: string) => {
      const res = await DocumentPicker.getDocumentAsync({ type: mime, multiple: true });
      if (res.canceled) return 0;
      const docs = await api.documents.upload(
        res.assets.map((a) => ({
          name: a.name,
          type: 'bank_statement' as const,
          sizeKb: Math.max(1, Math.round((a.size ?? 0) / 1024)),
        })),
      );
      return docs.length;
    },
    onSuccess: (n) => setUploaded((x) => x + n),
  });

  const hasBusiness = profiles.data?.kinds.includes('business') ?? false;
  const done = () =>
    router.push({
      pathname: '/onboarding/credit/ready',
      params: {
        connected: [
          banks.length && 'bank',
          uploaded && 'uploads',
          (records.data?.length ?? 0) > 0 && 'records',
          hasBusiness && 'business',
        ]
          .filter(Boolean)
          .join(','),
      },
    });

  return (
    <AuthScaffold
      look="form"
      onBack={() => router.back()}
      step={stepFor('credit', 'connect')}
      title="Add your financial records"
      subtitle="Bring in the ways you earn and spend. More evidence gives a clearer, fairer profile."
      footer={
        <>
          <Button variant="primary" label="Finish" onPress={done} />
          <Button
            variant="ghost"
            label="Skip for now"
            onPress={() => router.push('/onboarding/credit/ready')}
          />
        </>
      }
    >
      {sources.isError && <Banner tone="danger">{errorMessage(sources.error)}</Banner>}
      {(link.isError || upload.isError) && (
        <Banner tone="danger">{errorMessage(link.error ?? upload.error)}</Banner>
      )}
      <Card style={{ gap: 12 }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Text variant="bodyLarge" weight="600">
            Bank accounts
          </Text>
          {sources.data && (
            <Text variant="small" weight="500" color="brandAccent">
              {banks.length} of {MAX_LINKED_BANKS} linked
            </Text>
          )}
        </View>
        {banks.map((b) => (
          <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconCircle Icon={Landmark} size={40} />
            <View style={{ flex: 1 }}>
              <Text weight="600">{b.provider ?? b.title}</Text>
              <Text variant="small" color="textMuted">
                via Mono
              </Text>
            </View>
            <Pill label="Connected" tone="success" />
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          disabled={full || link.isPending}
          onPress={() => link.mutate()}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: full ? t.color.borderSubtle : t.color.brandAccent,
            backgroundColor: full ? t.color.surfaceDisabled : t.color.brandAccentSubtle,
          }}
        >
          {link.isPending ? (
            <ActivityIndicator color={t.color.brandAccent} />
          ) : (
            <Plus color={full ? t.color.textDisabled : t.color.brandAccent} size={18} />
          )}
          <Text weight="600" color={full ? 'textDisabled' : 'brandAccent'}>
            {full ? 'You have linked 5 banks' : 'Link another bank account'}
          </Text>
        </Pressable>
        <Text variant="small" color="textMuted">
          Each bank asks for your permission. Your BVN never opens an account for us.
        </Text>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="bodyLarge" weight="600">
            Upload records
          </Text>
          {uploaded > 0 && (
            <Text variant="small" weight="500" color="brandAccent">
              {uploaded} added
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {fileTypes.map((f) => (
            <Pressable
              key={f.key}
              accessibilityRole="button"
              accessibilityLabel={`Upload ${f.label} ${f.detail.toLowerCase()}`}
              onPress={() => upload.mutate(f.mime)}
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 6,
                paddingVertical: 12,
                borderRadius: 14,
                backgroundColor: t.color.surfaceSecondary,
              }}
            >
              <IconCircle Icon={f.Icon} size={36} />
              <Text variant="small" weight="600">
                {f.label}
              </Text>
              <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
                {f.detail}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/onboarding/credit/record')}
      >
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: t.color.statusWarningBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PencilLine color={t.color.statusWarning} size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text weight="600">Add records yourself</Text>
            <Text variant="small" color="textSecondary">
              {(records.data?.length ?? 0) > 0
                ? `${records.data!.length} added. Mostly cash? Log sales, expenses and debts.`
                : 'Mostly cash? Log sales, expenses and debts by hand.'}
            </Text>
          </View>
          <ChevronRight color={t.color.textMuted} size={18} />
        </Card>
      </Pressable>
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
      look="form"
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
      {/* Figma I5: a solid green 64 px disc with a white tick. */}
      <View
        accessibilityLabel="Done"
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignSelf: 'center',
          backgroundColor: palette.success[700],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Check size={34} color="#ffffff" strokeWidth={2.5} />
      </View>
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
          ○ Add more records to improve completeness
        </Text>
      </Card>
    </AuthScaffold>
  );
}
