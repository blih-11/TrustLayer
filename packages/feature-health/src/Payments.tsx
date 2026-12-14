import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Plus,
  Receipt,
  Wallet,
  XCircle,
} from 'lucide-react-native';
import type { Payment, PayMethod } from '@trustlayer/types';
import {
  api,
  errorMessage,
  naira,
  shortDate,
  useMutation,
  useQueryClient,
} from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  ConfirmSheet,
  DetailScreen,
  EmptyState,
  HeroCard,
  IconCircle,
  KeyValue,
  ListGroup,
  Outcome,
  Pill,
  ProgressBar,
  RadioOption,
  Row,
  Screen,
  Segmented,
  SkeletonList,
  TabHeader,
  Text,
  TextField,
  Working,
} from '@trustlayer/ui-native';
import { hk, useApplication, useApplications, useMethods, usePayment, usePayments } from './hooks';
import { methodLabel, paymentKindLabel, paymentStatusLabel, paymentTone } from './shared';

const back = () => router.back();
const go = (href: string) => router.push(href as never);
const replace = (href: string) => router.replace(href as never);
const white = (o: number) => `rgba(255,255,255,${o})`;
const methodIcon = {
  card: CreditCard,
  transfer: Landmark,
  bank: Landmark,
  wallet: Wallet,
} as const;

/** Card, transfer and linked methods for a payment. */
function MethodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const methods = useMethods();
  return (
    <ListGroup title="Pay with">
      {(methods.data ?? []).map((m) => (
        <RadioOption
          key={m.id}
          title={m.label}
          detail={m.detail}
          selected={value === m.id}
          onPress={() => onChange(m.id)}
        />
      ))}
      <RadioOption
        title="New card"
        detail="Debit card, paid securely"
        selected={value === 'card'}
        onPress={() => onChange('card')}
      />
      <RadioOption
        title="Bank transfer"
        detail="We give you account details"
        selected={value === 'transfer'}
        onPress={() => onChange('transfer')}
      />
    </ListGroup>
  );
}

const kindFor = (value: string, methods?: PayMethod[]): Payment['method'] => {
  if (value === 'card' || value === 'transfer') return value;
  return methods?.find((m) => m.id === value)?.kind ?? 'card';
};

function usePay() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.health.pay,
    onSuccess: (p) => {
      qc.setQueryData(hk.payment(p.id), p);
      qc.invalidateQueries({ queryKey: hk.payments });
      replace(`/health/payment/${p.id}`);
    },
  });
}

/** H6 Pay contribution · H6-a method · H6-b already paid */
export function DepositScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const methods = useMethods();
  const [method, setMethod] = useState('');
  const pay = usePay();
  if (!app.data?.offer)
    return (
      <DetailScreen title="Your contribution" onBack={back}>
        {app.isError ? (
          <Banner tone="danger">{errorMessage(app.error)}</Banner>
        ) : (
          <SkeletonList rows={3} />
        )}
      </DetailScreen>
    );
  const a = app.data;
  const amount = a.offer!.contribution;
  if (a.status !== 'awaiting_deposit')
    return (
      <DetailScreen
        footer={
          <Button label="View request" onPress={() => replace(`/health/applications/${id}`)} />
        }
      >
        <Outcome
          Icon={CheckCircle2}
          tone="success"
          title="Contribution already paid"
          body="We are paying your hospital. You will be notified when it is done."
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title="Your contribution"
      onBack={back}
      footer={
        <Button
          label={`Pay ${naira(amount)}`}
          disabled={!method}
          loading={pay.isPending}
          onPress={() =>
            pay.mutate({
              applicationId: id,
              kind: 'deposit',
              amount,
              method: kindFor(method, methods.data),
            })
          }
        />
      }
    >
      <HeroCard style={{ gap: 6 }}>
        <Text variant="small" style={{ color: white(0.75) }}>
          You pay now
        </Text>
        <Text variant="display" style={{ color: '#fff' }}>
          {naira(amount)}
        </Text>
        <Text
          variant="small"
          style={{ color: white(0.75) }}
        >{`Then we pay ${a.hospital.name} ${naira(a.offer!.financed)}`}</Text>
      </HeroCard>
      {pay.isError && <Banner tone="danger">{errorMessage(pay.error)}</Banner>}
      <MethodPicker value={method} onChange={setMethod} />
    </DetailScreen>
  );
}

/** H9 Make a payment · H9-a amount · H9-b method · H8-c nothing due */
export function PayScreen() {
  const { app: appId } = useLocalSearchParams<{ app?: string }>();
  const apps = useApplications();
  const methods = useMethods();
  const active = (apps.data ?? []).filter(
    (a) => a.status === 'settled' && a.plan && a.plan.outstanding > 0,
  );
  const [chosen, setChosen] = useState<string | null>(appId ?? null);
  const a = active.find((x) => x.id === chosen) ?? active[0];
  const [mode, setMode] = useState<'next' | 'all' | 'other'>('next');
  const [other, setOther] = useState('');
  const [method, setMethod] = useState('');
  const pay = usePay();
  if (apps.isPending)
    return (
      <DetailScreen title="Make a payment" onBack={back}>
        <SkeletonList rows={3} />
      </DetailScreen>
    );
  if (!a)
    return (
      <DetailScreen footer={<Button label="Back" onPress={back} />}>
        <Outcome
          Icon={CheckCircle2}
          tone="success"
          title="Nothing to pay"
          body="You have no payments due right now."
        />
      </DetailScreen>
    );
  const plan = a.plan!;
  const nextDue = plan.instalments.find((i) => i.status !== 'paid');
  const amount =
    mode === 'next'
      ? (nextDue?.amount ?? 0)
      : mode === 'all'
        ? plan.outstanding
        : Number(other.replace(/\D/g, '')) || 0;
  const tooMuch = amount > plan.outstanding;
  return (
    <DetailScreen
      title="Make a payment"
      onBack={back}
      footer={
        <Button
          label={amount ? `Pay ${naira(amount)}` : 'Pay'}
          disabled={!method || !amount || tooMuch}
          loading={pay.isPending}
          onPress={() =>
            pay.mutate({
              applicationId: a.id,
              kind: mode === 'all' ? 'early_repayment' : 'instalment',
              amount,
              method: kindFor(method, methods.data),
            })
          }
        />
      }
    >
      {active.length > 1 && (
        <ListGroup title="Plan">
          {active.map((x) => (
            <RadioOption
              key={x.id}
              title={x.hospital.name}
              detail={`${x.reference} · ${naira(x.plan!.outstanding)} left`}
              selected={x.id === a.id}
              onPress={() => setChosen(x.id)}
            />
          ))}
        </ListGroup>
      )}
      <Card style={{ gap: 12 }}>
        <KeyValue label="Plan" value={`${a.hospital.name} · ${a.reference}`} />
        <KeyValue label="Left to pay" value={naira(plan.outstanding)} />
        {nextDue && (
          <KeyValue
            label="Next payment"
            value={`${naira(nextDue.amount)} · ${shortDate(nextDue.dueDate)}`}
          />
        )}
      </Card>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'next', label: 'Next due' },
          ...(plan.earlyRepaymentAllowed ? [{ value: 'all' as const, label: 'Pay it all' }] : []),
          { value: 'other', label: 'Other' },
        ]}
      />
      {mode === 'other' && (
        <TextField
          label="Amount (₦)"
          keyboardType="number-pad"
          value={other}
          onChangeText={setOther}
          error={tooMuch ? `You only owe ${naira(plan.outstanding)}.` : null}
        />
      )}
      {mode === 'all' && <Banner tone="success">Paying early has no extra charge.</Banner>}
      {pay.isError && <Banner tone="danger">{errorMessage(pay.error)}</Banner>}
      <MethodPicker value={method} onChange={setMethod} />
    </DetailScreen>
  );
}

/** H7 Processing · H7-a Confirmed · H7-b Failed · H7-c transfer pending */
export function PaymentStatusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePayment(id);
  const app = useApplication(p.data?.applicationId ?? '');
  if (!p.data)
    return (
      <DetailScreen>
        <Working title="Processing payment" body="Please keep the app open." />
      </DetailScreen>
    );
  const x = p.data;
  if (x.status === 'processing')
    return (
      <DetailScreen>
        <Working
          title="Processing payment"
          body="We are waiting for your bank to confirm. This takes a few seconds."
        />
      </DetailScreen>
    );
  if (x.status === 'pending')
    return (
      <DetailScreen
        title="Bank transfer"
        footer={
          <Button variant="outline" label="I'll do it later" onPress={() => replace('/health')} />
        }
      >
        <Text variant="heading2">{`Transfer ${naira(x.amount)}`}</Text>
        <Text color="textSecondary">
          Send the exact amount to this account. We confirm it automatically, usually within
          minutes.
        </Text>
        <Card style={{ gap: 12 }}>
          <KeyValue label="Bank" value="Sample Bank A" />
          <KeyValue label="Account number" value="0123456789" mono />
          <KeyValue label="Account name" value="TrustLayer Collections" />
          <KeyValue label="Reference" value={x.reference} mono />
        </Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Clock size={16} color="#888" />
          <Text variant="small" color="textMuted">
            Waiting for your transfer…
          </Text>
        </View>
      </DetailScreen>
    );
  if (x.status === 'failed')
    return (
      <DetailScreen
        footer={
          <>
            <Button label="Try again" onPress={back} />
            <Button
              variant="ghost"
              label="Get help"
              onPress={() => replace(`/health/support/new?kind=payment_issue&payment=${x.id}`)}
            />
          </>
        }
      >
        <Outcome
          Icon={XCircle}
          tone="danger"
          title="Payment failed"
          body="Your bank declined it. No money left your account."
        />
      </DetailScreen>
    );
  const deposit = x.kind === 'deposit';
  return (
    <DetailScreen
      footer={
        <>
          <Button
            label={deposit ? 'Track your request' : 'Done'}
            onPress={() =>
              replace(deposit ? `/health/applications/${x.applicationId}` : '/health/payments')
            }
          />
          <Button
            variant="ghost"
            label="View receipt"
            onPress={() => replace(`/health/receipts/${x.id}`)}
          />
        </>
      }
    >
      <Outcome
        Icon={CheckCircle2}
        tone="success"
        title="Payment confirmed"
        body={
          deposit
            ? `We are now paying ${app.data?.hospital.name ?? 'your hospital'}. You will be notified when it is done.`
            : `${naira(x.amount)} was applied to ${app.data?.reference ?? 'your plan'}.`
        }
      />
    </DetailScreen>
  );
}

/** H8 Payments tab · H8-a no plan · H8-b history · H8-d methods */
export function PaymentsScreen() {
  const apps = useApplications();
  const payments = usePayments();
  const plans = (apps.data ?? []).filter((a) => a.status === 'settled' && a.plan);
  const live = plans.filter((a) => a.plan!.outstanding > 0);
  return (
    <Screen>
      <TabHeader title="Payments" subtitle="Plans, receipts and payment methods" />
      {apps.isPending ? (
        <SkeletonList rows={2} />
      ) : live.length === 0 ? (
        <EmptyState
          Icon={Receipt}
          title="No active plans"
          body="When your hospital is paid, your repayment plan shows here."
        />
      ) : (
        live.map((a) => {
          const p = a.plan!;
          const next = p.instalments.find((i) => i.status !== 'paid');
          return (
            <HeroCard key={a.id} style={{ gap: 20 }}>
              <View style={{ gap: 6 }}>
                <Text
                  variant="small"
                  style={{ color: white(0.75) }}
                >{`${a.hospital.name} · ${a.reference}`}</Text>
                <Text variant="heading1" style={{ color: '#fff' }}>
                  {naira(p.outstanding)}
                </Text>
                <Text
                  variant="small"
                  style={{ color: white(0.75) }}
                >{`left of ${naira(p.total)}`}</Text>
              </View>
              <View style={{ gap: 10 }}>
                <ProgressBar value={p.paid / p.total} color="#fff" />
                {next && (
                  <Text
                    variant="small"
                    style={{ color: white(0.9) }}
                  >{`Next: ${naira(next.amount)} on ${shortDate(next.dueDate)}`}</Text>
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="light"
                    label="Pay now"
                    onPress={() => go(`/health/pay?app=${a.id}`)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="lightOutline"
                    label="Details"
                    onPress={() => go(`/health/applications/${a.id}`)}
                  />
                </View>
              </View>
            </HeroCard>
          );
        })
      )}
      <ListGroup>
        <Row
          left={<IconCircle Icon={CreditCard} size={36} />}
          title="Payment methods"
          detail="Banks, cards and wallets"
          onPress={() => go('/health/methods')}
        />
        <Row
          left={<IconCircle Icon={Building2} size={36} />}
          title="Need help paying?"
          detail="Talk to us before a payment is late"
          onPress={() => go('/health/support/assistance')}
        />
      </ListGroup>
      <ListGroup title="History">
        {payments.isPending ? (
          <SkeletonList rows={3} />
        ) : (payments.data ?? []).length === 0 ? (
          <Row title="No payments yet" chevron={false} />
        ) : (
          payments.data!.map((p) => (
            <Row
              key={p.id}
              left={<IconCircle Icon={Receipt} size={36} />}
              title={`${paymentKindLabel[p.kind]} · ${naira(p.amount)}`}
              detail={`${shortDate(p.createdAt)} · ${methodLabel[p.method]}`}
              right={<Pill label={paymentStatusLabel[p.status]} tone={paymentTone[p.status]} />}
              onPress={() =>
                go(
                  p.status === 'confirmed' ? `/health/receipts/${p.id}` : `/health/payment/${p.id}`,
                )
              }
            />
          ))
        )}
      </ListGroup>
    </Screen>
  );
}

/** H10 Receipt · H10-a shared · H10-b not confirmed */
export function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePayment(id);
  const app = useApplication(p.data?.applicationId ?? '');
  const [shared, setShared] = useState(false);
  if (!p.data)
    return (
      <DetailScreen title="Receipt" onBack={back}>
        {p.isError ? (
          <Banner tone="danger">{errorMessage(p.error)}</Banner>
        ) : (
          <SkeletonList rows={3} />
        )}
      </DetailScreen>
    );
  const x = p.data;
  return (
    <DetailScreen
      title="Receipt"
      onBack={back}
      footer={
        x.status === 'confirmed' ? (
          <Button
            variant="outline"
            label={shared ? 'Saved' : 'Save receipt'}
            onPress={() => setShared(true)}
          />
        ) : undefined
      }
    >
      <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
        <Text variant="small" color="textMuted">
          {paymentKindLabel[x.kind]}
        </Text>
        <Text variant="heading1">{naira(x.amount)}</Text>
        <Pill label={paymentStatusLabel[x.status]} tone={paymentTone[x.status]} />
      </Card>
      {x.status !== 'confirmed' && (
        <Banner tone="warning">
          This is not a receipt yet. It becomes one when the payment is confirmed.
        </Banner>
      )}
      <Card style={{ gap: 12 }}>
        <KeyValue label="Reference" value={x.reference} mono />
        <KeyValue
          label="Request"
          value={app.data ? `${app.data.hospital.name} · ${app.data.reference}` : '—'}
        />
        <KeyValue label="Method" value={methodLabel[x.method]} />
        <KeyValue label="Started" value={shortDate(x.createdAt)} />
        <KeyValue label="Confirmed" value={x.confirmedAt ? shortDate(x.confirmedAt) : '—'} />
      </Card>
      {shared && <Banner tone="success">Receipt saved to your device.</Banner>}
    </DetailScreen>
  );
}

/** HM1 Payment methods · HM5 remove · HM6 default */
export function MethodsScreen() {
  const qc = useQueryClient();
  const methods = useMethods();
  const [remove, setRemove] = useState<PayMethod | null>(null);
  const del = useMutation({
    mutationFn: (id: string) => api.health.removeMethod(id),
    onSuccess: () => (qc.invalidateQueries({ queryKey: hk.methods }), setRemove(null)),
  });
  const makeDefault = useMutation({
    mutationFn: api.health.setDefaultMethod,
    onSuccess: (list) => qc.setQueryData(hk.methods, list),
  });
  return (
    <DetailScreen
      title="Payment methods"
      onBack={back}
      footer={
        <Button variant="outline" label="Add a method" onPress={() => go('/health/methods/add')} />
      }
    >
      {methods.isPending ? (
        <SkeletonList rows={3} />
      ) : (methods.data ?? []).length === 0 ? (
        <EmptyState
          Icon={CreditCard}
          title="No saved methods"
          body="Add a bank, card or wallet to pay faster."
        />
      ) : (
        <ListGroup>
          {methods.data!.map((m) => (
            <Row
              key={m.id}
              left={<IconCircle Icon={methodIcon[m.kind]} size={36} />}
              title={m.label}
              detail={`${m.detail}${m.balance !== null ? ` · ${naira(m.balance)}` : ''}`}
              right={m.isDefault ? <Pill label="Default" tone="success" /> : undefined}
              onPress={() => setRemove(m)}
            />
          ))}
        </ListGroup>
      )}
      <Text variant="small" color="textMuted">
        Tap a method to make it your default or remove it.
      </Text>
      <ConfirmSheet
        visible={!!remove}
        Icon={CreditCard}
        tone="info"
        title={remove?.label ?? ''}
        body={remove?.detail ?? ''}
        onClose={() => setRemove(null)}
      >
        {del.isError && <Banner tone="danger">{errorMessage(del.error)}</Banner>}
        {remove && !remove.isDefault && (
          <Button
            label="Make default"
            loading={makeDefault.isPending}
            onPress={() => (makeDefault.mutate(remove.id), setRemove(null))}
          />
        )}
        <Button
          variant="danger"
          label="Remove"
          loading={del.isPending}
          onPress={() => remove && del.mutate(remove.id)}
        />
        <Button variant="ghost" label="Close" onPress={() => setRemove(null)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** HM2 Add bank · HM3 Add card · HM4 Add wallet · HM7 added */
export function AddMethodScreen() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<PayMethod['kind']>('bank');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const add = useMutation({
    mutationFn: () => {
      const digits = b.replace(/\D/g, '');
      const detail =
        kind === 'card'
          ? `•••• ${digits.slice(-4)}`
          : kind === 'bank'
            ? `•••• ${digits.slice(-4)}`
            : b.trim();
      return api.health.addMethod({ kind, label: a.trim(), detail });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: hk.methods }),
  });
  if (add.isSuccess)
    return (
      <DetailScreen footer={<Button label="Done" onPress={back} />}>
        <Outcome
          Icon={Plus}
          tone="success"
          title="Method added"
          body={`${add.data.label} is ready to use for payments.`}
        />
      </DetailScreen>
    );
  const valid =
    a.trim().length > 1 &&
    (kind === 'card'
      ? b.replace(/\D/g, '').length >= 12
      : kind === 'bank'
        ? b.replace(/\D/g, '').length === 10
        : b.trim().length > 3);
  return (
    <DetailScreen
      title="Add a method"
      onBack={back}
      footer={
        <Button
          label="Add"
          disabled={!valid}
          loading={add.isPending}
          onPress={() => add.mutate()}
        />
      }
    >
      <Segmented
        value={kind}
        onChange={(k) => (setKind(k), setA(''), setB(''))}
        options={[
          { value: 'bank', label: 'Bank' },
          { value: 'card', label: 'Card' },
          { value: 'wallet', label: 'Wallet' },
        ]}
      />
      {add.isError && <Banner tone="danger">{errorMessage(add.error)}</Banner>}
      {kind === 'bank' && (
        <>
          <TextField label="Bank name" value={a} onChangeText={setA} />
          <TextField
            label="Account number"
            keyboardType="number-pad"
            maxLength={10}
            value={b}
            onChangeText={setB}
            helper="10 digits"
          />
          <Text variant="small" color="textMuted">
            You approve each debit. We never take money without your say.
          </Text>
        </>
      )}
      {kind === 'card' && (
        <>
          <TextField label="Name on card" value={a} onChangeText={setA} />
          <TextField label="Card number" keyboardType="number-pad" value={b} onChangeText={setB} />
          <Text variant="small" color="textMuted">
            Your card is stored by our payment partner, not on TrustLayer.
          </Text>
        </>
      )}
      {kind === 'wallet' && (
        <>
          <TextField label="Wallet provider" value={a} onChangeText={setA} />
          <TextField label="Phone or wallet ID" value={b} onChangeText={setB} />
        </>
      )}
    </DetailScreen>
  );
}
