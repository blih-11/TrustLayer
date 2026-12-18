import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ArrowDownLeft, ArrowUpRight, Camera, Handshake } from 'lucide-react-native';
import {
  recordKindSchema,
  recordLabels,
  type FinancialProfile,
  type ManualRecord,
  type RecordKind,
} from '@trustlayer/types';
import { api, errorMessage, naira, useMutation, useQueryClient } from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  ChipGrid,
  ChoiceChip,
  DetailScreen,
  Pill,
  ProfileSwitch,
  SkeletonList,
  Text,
  TextField,
  useTheme,
} from '@trustlayer/ui-native';
import { keys, useFinancialProfiles, useRecords } from './hooks';

const back = () => router.back();
const isIn = (k: RecordKind) => k === 'money_in' || k === 'owed_to_me';

function RecordRow({ r }: { r: ManualRecord }) {
  const t = useTheme();
  const owed = r.kind === 'owed_to_me' || r.kind === 'i_owe';
  const Icon = owed ? Handshake : r.kind === 'money_in' ? ArrowDownLeft : ArrowUpRight;
  const tint = owed
    ? { bg: t.color.statusWarningBg, fg: t.color.statusWarning }
    : r.kind === 'money_in'
      ? { bg: t.color.brandAccentSubtle, fg: t.color.brandAccent }
      : { bg: t.color.surfaceSecondary, fg: t.color.textMuted };
  const date = new Date(r.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: tint.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon color={tint.fg} size={16} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="600">{r.note}</Text>
        <Text variant="small" color="textMuted">
          {`${date} · ${r.hasProof ? 'receipt attached' : 'no receipt'}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text
          variant="figure"
          style={{
            color: owed
              ? t.color.statusWarning
              : r.kind === 'money_in'
                ? t.color.brandAccent
                : t.color.textPrimary,
          }}
        >
          {owed ? naira(r.amount) : `${isIn(r.kind) ? '+' : '−'}${naira(r.amount)}`}
        </Text>
        <Pill label={r.profile === 'business' ? 'Business' : 'Personal'} tone="info" />
      </View>
    </View>
  );
}

/** D1 Your own records (cash earners). Marked "Added by you" so lenders know they are self-reported. */
export function RecordsScreen() {
  const t = useTheme();
  const records = useRecords();
  const list = records.data ?? [];
  const month = new Date().getMonth();
  const thisMonth = list.filter((r) => new Date(r.date).getMonth() === month);
  const cashIn = thisMonth.filter((r) => r.kind === 'money_in').reduce((s, r) => s + r.amount, 0);
  const cashOut = thisMonth.filter((r) => r.kind === 'money_out').reduce((s, r) => s + r.amount, 0);
  return (
    <DetailScreen
      title="Your own records"
      onBack={back}
      footer={<Button label="Add a record" onPress={() => router.push('/credit/records/new')} />}
    >
      <Card
        style={{
          backgroundColor: t.color.brandAccentSubtle,
          borderColor: 'transparent',
          padding: 14,
        }}
      >
        <Text variant="small">
          For money that never touches a bank. Records you add are marked “Added by you”, so lenders
          know you reported them.
        </Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          { label: 'Cash in this month', value: naira(cashIn), accent: true },
          { label: 'Cash out this month', value: naira(cashOut), accent: false },
        ].map((x) => (
          <Card key={x.label} style={{ flex: 1, padding: 14, gap: 6 }}>
            <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
              {x.label}
            </Text>
            <Text
              variant="figure"
              color={x.accent ? 'brandAccent' : 'textPrimary'}
              style={{ fontSize: 18 }}
            >
              {x.value}
            </Text>
          </Card>
        ))}
      </View>
      {records.isPending ? (
        <SkeletonList rows={4} />
      ) : list.length === 0 ? (
        <Card style={{ gap: 6 }}>
          <Text weight="600">No records yet</Text>
          <Text variant="small" color="textSecondary">
            Log cash sales, expenses and money people owe you. It helps when most of your money is
            cash.
          </Text>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 6 }}>
          {list.map((r, i) => (
            <View key={r.id}>
              {i > 0 && <View style={{ height: 1, backgroundColor: t.color.borderSubtle }} />}
              <RecordRow r={r} />
            </View>
          ))}
        </Card>
      )}
      <Card style={{ padding: 14 }}>
        <Text variant="small" color="textSecondary">
          Tip: attach a photo of a receipt or notebook page. Records with proof count for more.
        </Text>
      </Card>
    </DetailScreen>
  );
}

/** D2 Add a record (also opened from onboarding I4 and from Improve your result). */
export function RecordFormScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ profile?: FinancialProfile }>();
  const profiles = useFinancialProfiles();
  const hasBusiness = profiles.data?.kinds.includes('business') ?? false;
  const [kind, setKind] = useState<RecordKind>('money_in');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [profile, setProfile] = useState<FinancialProfile>(params.profile ?? 'personal');
  const [hasProof, setHasProof] = useState(false);
  const value = Number(amount.replace(/[^\d]/g, ''));
  const save = useMutation({
    mutationFn: () =>
      api.records.create({
        kind,
        amount: value,
        note: note.trim(),
        date,
        profile: hasBusiness ? profile : 'personal',
        hasProof,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.records });
      back();
    },
  });
  return (
    <DetailScreen
      title="Add a record"
      onBack={back}
      footer={
        <Button
          label="Save record"
          disabled={!value || !note.trim()}
          loading={save.isPending}
          onPress={() => save.mutate()}
        />
      }
    >
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <Text weight="600">What kind of record?</Text>
      <ChipGrid>
        {recordKindSchema.options.map((k) => (
          <ChoiceChip
            key={k}
            label={recordLabels[k]}
            selected={kind === k}
            onPress={() => setKind(k)}
          />
        ))}
      </ChipGrid>
      <TextField
        label="Amount (₦)"
        value={amount ? Number(amount.replace(/[^\d]/g, '') || 0).toLocaleString('en-NG') : ''}
        onChangeText={setAmount}
        keyboardType="number-pad"
        placeholder="38,000"
      />
      <TextField
        label="What was it for?"
        value={note}
        onChangeText={setNote}
        placeholder="Cash sales at the stall"
      />
      <TextField
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
        helper="Use the day the money moved"
      />
      {hasBusiness && (
        <View style={{ gap: 6 }}>
          <Text variant="small" weight="500" color="textSecondary">
            Which profile is this for?
          </Text>
          <ProfileSwitch
            options={[
              { value: 'personal', label: 'Personal' },
              { value: 'business', label: 'Business' },
            ]}
            value={profile}
            onChange={setProfile}
          />
        </View>
      )}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hasProof }}
        onPress={async () => {
          if (hasProof) return setHasProof(false);
          // The photo upload itself is PROPOSED (POST /records/:id/proof); we keep the flag for now.
          const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.7,
          });
          if (!res.canceled) setHasProof(true);
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 14,
          borderRadius: 16,
          borderWidth: 1,
          borderStyle: hasProof ? 'solid' : 'dashed',
          borderColor: t.color.brandAccent,
          backgroundColor: t.color.brandAccentSubtle,
        }}
      >
        <Camera color={t.color.brandAccent} size={20} />
        <View style={{ flex: 1 }}>
          <Text weight="600" color="brandAccent">
            {hasProof ? 'Receipt photo added' : 'Add a receipt photo'}
          </Text>
          <Text variant="small" color="textMuted">
            Optional, but it makes the record stronger
          </Text>
        </View>
      </Pressable>
    </DetailScreen>
  );
}
