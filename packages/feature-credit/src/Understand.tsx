import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, Check } from 'lucide-react-native';
import {
  answerKindSchema,
  answerLabels,
  type AnswerKind,
  type FinancialProfile,
  type ReviewTransaction,
} from '@trustlayer/types';
import { api, errorMessage, naira, useMutation, useQueryClient } from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  ChipGrid,
  ChoiceChip,
  DetailScreen,
  ProgressBar,
  SkeletonList,
  Text,
  useTheme,
} from '@trustlayer/ui-native';
import { keys, useProfileView, useReview } from './hooks';
import { AttentionRow, EvidenceBadge } from './shared';

const back = () => router.back();
const when = (iso: string, time = false) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(time ? { year: 'numeric', hour: 'numeric', minute: '2-digit' } : {}),
  });
const signed = (x: ReviewTransaction) => `${x.direction === 'in' ? '+' : '−'}${naira(x.amount)}`;

/** Refresh everything an answer can change: the list, Home, and the assessment. */
function useAfterAnswer(profile: FinancialProfile) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: keys.review(profile) });
    qc.invalidateQueries({ queryKey: ['summary'] });
    qc.invalidateQueries({ queryKey: ['analysis'] });
  };
}

/** "4 payments need your answer" row for Home and the Income breakdown. */
export function NeedsAnswerRow({ profile }: { profile: FinancialProfile }) {
  const review = useReview(profile);
  const setProfile = useProfileView((s) => s.setProfile);
  const open = (review.data?.items ?? []).filter((x) => x.status !== 'verified').length;
  if (!open) return null;
  return (
    <AttentionRow
      title={`${open} ${open === 1 ? 'payment needs' : 'payments need'} your answer`}
      onPress={() => {
        setProfile(profile);
        router.push('/credit/understand');
      }}
    />
  );
}

function TxRow({ x, onPress }: { x: ReviewTransaction; onPress?: () => void }) {
  const t = useTheme();
  const Arrow = x.direction === 'in' ? ArrowDownLeft : ArrowUpRight;
  const label =
    x.status === 'likely' && x.guess
      ? `Likely · ${x.guess.confidence}%`
      : x.status === 'verified'
        ? 'By you'
        : 'Unknown';
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor:
            x.direction === 'in' ? t.color.brandAccentSubtle : t.color.surfaceSecondary,
        }}
      >
        <Arrow color={x.direction === 'in' ? t.color.brandAccent : t.color.textMuted} size={16} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="600">{x.counterparty}</Text>
        <Text variant="small" color="textMuted">
          {x.status === 'likely' && x.guess
            ? `${x.guess.label}? · ${when(x.date)}`
            : `${x.account.split(' · ')[0]} · ${when(x.date)}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text variant="figure" color={x.direction === 'in' ? 'brandAccent' : 'textPrimary'}>
          {signed(x)}
        </Text>
        <EvidenceBadge status={x.status} label={label} />
      </View>
    </Pressable>
  );
}

const Divider = () => {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.color.borderSubtle }} />;
};

function Group({
  items,
  onOpen,
}: {
  items: ReviewTransaction[];
  onOpen: (x: ReviewTransaction) => void;
}) {
  return (
    <Card style={{ paddingVertical: 6 }}>
      {items.map((x, i) => (
        <View key={x.id}>
          {i > 0 && <Divider />}
          <TxRow x={x} onPress={() => onOpen(x)} />
        </View>
      ))}
    </Card>
  );
}

const openTx = (x: ReviewTransaction) =>
  router.push({
    pathname: x.status === 'likely' ? '/credit/understand/confirm/[id]' : '/credit/understand/[id]',
    params: { id: x.id },
  });

/** T1 Help us understand: payments to explain (unknown) or confirm (likely). */
export function UnderstandScreen() {
  const profile = useProfileView((s) => s.profile);
  const review = useReview(profile);
  const items = review.data?.items ?? [];
  const unknown = items.filter((x) => x.status === 'unknown');
  const likely = items.filter((x) => x.status === 'likely');
  const first = unknown[0] ?? likely[0];
  return (
    <DetailScreen
      title="Help us understand"
      onBack={back}
      footer={
        first ? (
          <>
            <Button label="Start with the first one" onPress={() => openTx(first)} />
            <Button variant="ghost" label="Do this later" onPress={back} />
          </>
        ) : (
          <Button label="Back to analysis" onPress={back} />
        )
      }
    >
      {!review.data ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <Text variant="bodyLarge" weight="600">
              We never guess what money is for
            </Text>
            <Text variant="small" color="textSecondary">
              Tell us about these payments so your income and spending are counted correctly.
            </Text>
            <ProgressBar value={review.data.total ? review.data.reviewed / review.data.total : 1} />
            <Text variant="caption" weight="600" color="brandAccent" style={{ letterSpacing: 0 }}>
              {review.data.reviewed} of {review.data.total} reviewed
            </Text>
          </Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                ['verified', 'Confirmed by you or a document'],
                ['likely', 'A pattern we noticed'],
                ['unknown', 'Not counted yet'],
              ] as const
            ).map(([s, d]) => (
              <Card key={s} style={{ flex: 1, padding: 10, gap: 6 }}>
                <EvidenceBadge status={s} />
                <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
                  {d}
                </Text>
              </Card>
            ))}
          </View>
          {unknown.length > 0 && (
            <>
              <Text variant="caption" weight="600" color="textMuted" uppercase>
                Needs your answer
              </Text>
              <Group items={unknown} onOpen={openTx} />
            </>
          )}
          {likely.length > 0 && (
            <>
              <Text variant="caption" weight="600" color="textMuted" uppercase>
                Please confirm
              </Text>
              <Group items={likely} onOpen={openTx} />
            </>
          )}
          {!first && (
            <Card style={{ alignItems: 'center', gap: 6 }}>
              <Check color="#0E9686" size={28} />
              <Text weight="600">All caught up</Text>
              <Text variant="small" color="textSecondary" style={{ textAlign: 'center' }}>
                Every payment in this profile is explained.
              </Text>
            </Card>
          )}
        </>
      )}
    </DetailScreen>
  );
}

function TxHeader({ x }: { x: ReviewTransaction }) {
  return (
    <Card style={{ alignItems: 'center', gap: 8 }}>
      <EvidenceBadge
        status={x.status}
        label={
          x.status === 'likely' && x.guess ? `Likely · ${x.guess.confidence}% sure` : undefined
        }
      />
      <Text variant="figureLarge">{signed(x)}</Text>
      <Text weight="600">{`${x.direction === 'in' ? 'From' : 'To'} ${x.counterparty}`}</Text>
      <Text variant="small" color="textMuted">
        {`${x.account} · ${when(x.date, true)}`}
      </Text>
    </Card>
  );
}

const useTx = (id: string) => {
  const profile = useProfileView((s) => s.profile);
  const review = useReview(profile);
  return { profile, x: review.data?.items.find((i) => i.id === id) };
};

/** T2 What was this for? (an unknown payment) */
export function ClarifyScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, x } = useTx(id);
  const [kind, setKind] = useState<AnswerKind | null>(null);
  const [applyAll, setApplyAll] = useState(true);
  const refresh = useAfterAnswer(profile);
  const save = useMutation({
    mutationFn: () => api.transactions.answer(id, kind!, applyAll),
    onSuccess: (tx) => {
      refresh();
      router.replace({ pathname: '/credit/understand/saved', params: { id: tx.id } });
    },
  });
  return (
    <DetailScreen
      title="What was this for?"
      onBack={back}
      footer={
        <>
          <Button
            label="Save answer"
            disabled={!kind}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
          <Button variant="ghost" label="Skip, leave it as unknown" onPress={back} />
        </>
      }
    >
      {!x ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
          <TxHeader x={x} />
          <Card style={{ gap: 10 }}>
            <Text variant="caption" weight="600" color="brandAccent" uppercase>
              What we can see
            </Text>
            <Text variant="small">{x.canSee}</Text>
            <Divider />
            <Text variant="caption" weight="600" color="statusWarning" uppercase>
              What we cannot tell
            </Text>
            <Text variant="small">{x.cannotTell}</Text>
          </Card>
          <Text weight="600">Choose the closest answer</Text>
          <ChipGrid>
            {answerKindSchema.options.map((k) => (
              <ChoiceChip
                key={k}
                label={answerLabels[k]}
                selected={kind === k}
                onPress={() => setKind(k)}
              />
            ))}
          </ChipGrid>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="small" weight="600">
                {`Use this for future payments from ${x.counterparty.split(' ')[0]}`}
              </Text>
              <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
                You can change it any time
              </Text>
            </View>
            <Switch
              value={applyAll}
              onValueChange={setApplyAll}
              trackColor={{ true: t.color.chart1, false: t.color.borderDefault }}
              thumbColor="#ffffff"
            />
          </Card>
        </>
      )}
    </DetailScreen>
  );
}

/** T3 Is this right? (confirm a likely pattern) */
export function ConfirmGuessScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, x } = useTx(id);
  const refresh = useAfterAnswer(profile);
  const confirm = useMutation({
    mutationFn: (correct: boolean) => api.transactions.confirm(id, correct),
    onSuccess: (tx, correct) => {
      refresh();
      if (correct) router.replace({ pathname: '/credit/understand/saved', params: { id: tx.id } });
      else router.replace({ pathname: '/credit/understand/[id]', params: { id: tx.id } });
    },
  });
  const g = x?.guess;
  return (
    <DetailScreen
      title="Is this right?"
      onBack={back}
      footer={
        <>
          <Button
            label={g?.kind === 'own_account' ? 'Yes, it is my own account' : 'Yes, that is right'}
            loading={confirm.isPending && confirm.variables === true}
            onPress={() => confirm.mutate(true)}
          />
          <Button
            variant="outline"
            label="No, it is something else"
            loading={confirm.isPending && confirm.variables === false}
            onPress={() => confirm.mutate(false)}
          />
        </>
      }
    >
      {!x || !g ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          {confirm.isError && <Banner tone="danger">{errorMessage(confirm.error)}</Banner>}
          <TxHeader x={x} />
          <Card style={{ gap: 12 }}>
            <Text variant="bodyLarge" weight="600">
              {`We think this is ${g.label.charAt(0).toLowerCase()}${g.label.slice(1)}`}
            </Text>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="small" color="textMuted">
                  How sure we are
                </Text>
                <Text variant="identifier" color="statusWarning">
                  {g.confidence}%
                </Text>
              </View>
              <ProgressBar value={g.confidence / 100} color={t.color.chart4} />
            </View>
            <Text variant="caption" weight="600" color="textMuted" uppercase>
              Why we think so
            </Text>
            {g.reasons.map((r) => (
              <View key={r} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View
                  style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.color.chart1 }}
                />
                <Text variant="small" style={{ flex: 1 }}>
                  {r}
                </Text>
              </View>
            ))}
          </Card>
          <Banner tone="warning">
            {x.direction === 'out'
              ? 'Until you confirm, this is not counted as spending or as money leaving your business.'
              : 'Until you confirm, this is not counted as income.'}
          </Banner>
        </>
      )}
    </DetailScreen>
  );
}

/** T4 Answer saved: what the answers changed. */
export function AnswerSavedScreen() {
  const t = useTheme();
  const profile = useProfileView((s) => s.profile);
  const review = useReview(profile);
  const items = review.data?.items ?? [];
  const done = items.filter((x) => x.status === 'verified' && x.effect);
  const next = items.find((x) => x.status !== 'verified');
  return (
    <DetailScreen
      title="Help us understand"
      onBack={() => router.replace('/credit/understand')}
      footer={
        <>
          {next && (
            <Button
              label="Review the next one"
              onPress={() =>
                router.replace(
                  next.status === 'likely'
                    ? { pathname: '/credit/understand/confirm/[id]', params: { id: next.id } }
                    : { pathname: '/credit/understand/[id]', params: { id: next.id } },
                )
              }
            />
          )}
          <Button
            variant={next ? 'ghost' : 'primary'}
            label="Back to analysis"
            onPress={() => router.navigate('/credit/analysis')}
          />
        </>
      }
    >
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: t.color.brandAccentSubtle,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Check color={t.color.brandAccent} size={28} />
        </View>
        <Text variant="heading3">Thanks, that helps</Text>
        {review.data && (
          <Text variant="small" weight="600" color="brandAccent">
            {review.data.reviewed} of {review.data.total} reviewed
          </Text>
        )}
      </Card>
      {done.length > 0 && (
        <Card style={{ paddingVertical: 6 }}>
          <Text
            variant="caption"
            weight="600"
            color="textMuted"
            uppercase
            style={{ paddingTop: 10 }}
          >
            What changed
          </Text>
          {done.map((x, i) => (
            <View key={x.id}>
              {i > 0 && <Divider />}
              <View
                style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12 }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text variant="small" weight="600">
                    {`${naira(x.amount)} ${x.direction === 'in' ? 'from' : 'to'} ${x.counterparty}`}
                  </Text>
                  <Text variant="small" color="textMuted">
                    {x.effect}
                  </Text>
                </View>
                <EvidenceBadge status="verified" label="By you" />
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card style={{ padding: 14 }}>
        <Text variant="small" color="textSecondary">
          Your assessment uses these answers next time it runs. You can change any answer from Data.
        </Text>
      </Card>
    </DetailScreen>
  );
}
