import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Building2,
  CheckCircle2,
  CircleSlash,
  FileText,
  Landmark,
  Search,
  ShieldCheck,
  Clock,
} from 'lucide-react-native';
import type { Application } from '@trustlayer/types';
import {
  api,
  errorMessage,
  naira,
  relativeTime,
  shortDate,
  useMutation,
  useQuery,
  useQueryClient,
} from '@trustlayer/mobile-core';
import { useIdentity, useStepUp } from '@trustlayer/feature-account';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  ConfirmSheet,
  DetailScreen,
  EmptyState,
  HeroCard,
  IconCircle,
  KeyValue,
  ListGroup,
  Outcome,
  RadioOption,
  Row,
  Screen,
  SectionTitle,
  SkeletonList,
  StepProgress,
  StepStatus,
  TabHeader,
  Text,
  TextField,
  Working,
} from '@trustlayer/ui-native';
import { hk, nextStepHref, useApplication, useApplications } from './hooks';
import { Points, Schedule, StatusPill } from './shared';

const back = () => router.back();
const go = (href: string) => router.push(href as never);
const replace = (href: string) => router.replace(href as never);

/** Refresh every query that shows applications after a change. */
function useRefresh() {
  const qc = useQueryClient();
  return (a?: Application) => {
    if (a) qc.setQueryData(hk.app(a.id), a);
    qc.invalidateQueries({ queryKey: hk.apps });
    qc.invalidateQueries({ queryKey: hk.notices });
  };
}

function Loading({ title, error }: { title: string; error?: unknown }) {
  return (
    <DetailScreen title={title} onBack={back}>
      {error ? <Banner tone="danger">{errorMessage(error)}</Banner> : <SkeletonList rows={3} />}
    </DetailScreen>
  );
}

/** H2 Applications (Apply tab) · H2-a empty */
export function ApplicationsScreen() {
  const apps = useApplications();
  const list = apps.data ?? [];
  const open = list.filter((a) => !['settled', 'cancelled', 'declined'].includes(a.status));
  const past = list.filter((a) => ['settled', 'cancelled', 'declined'].includes(a.status));
  const row = (a: Application) => (
    <Row
      key={a.id}
      left={<IconCircle Icon={Building2} size={40} />}
      title={a.hospital.name}
      detail={`${a.reference} · ${naira(a.totalBill)} · ${relativeTime(a.updatedAt)}`}
      right={<StatusPill status={a.status} />}
      onPress={() => go(open.includes(a) ? nextStepHref(a) : `/health/applications/${a.id}`)}
    />
  );
  return (
    <Screen>
      <TabHeader title="Apply" subtitle="Your financing requests" />
      <HeroCard style={{ gap: 12 }}>
        <Text variant="heading3" style={{ color: '#fff' }}>
          Need help paying a hospital bill?
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.8)' }}>
          Find your hospital and enter the bill reference. We check the amount with the hospital.
        </Text>
        <Button variant="light" label="Find a hospital" onPress={() => go('/health/hospitals')} />
      </HeroCard>
      {apps.isPending ? (
        <SkeletonList rows={3} />
      ) : apps.isError ? (
        <Banner tone="danger">{errorMessage(apps.error)}</Banner>
      ) : list.length === 0 ? (
        <EmptyState
          Icon={FileText}
          title="No requests yet"
          body="When your hospital starts a request for you, or you start one, it shows here."
        />
      ) : (
        <>
          {open.length > 0 && <ListGroup title="In progress">{open.map(row)}</ListGroup>}
          {past.length > 0 && <ListGroup title="Past">{past.map(row)}</ListGroup>}
        </>
      )}
    </Screen>
  );
}

type Step = 'review' | 'consent' | 'declined' | 'link' | 'connecting' | 'failed' | 'linked';

/** A1 Review request · A1-a identity needed · A2 Permission · A2-a declined · A3 Bank · A3-a connecting · A3-b failed · A5 submit */
export function ReviewRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const identity = useIdentity();
  const refresh = useRefresh();
  const a0 = app.data;
  const [step, setStep] = useState<Step>('review');
  const [agree, setAgree] = useState({ read: false, share: false });
  const [provider, setProvider] = useState<string | null>(null);
  const [addBank, setAddBank] = useState(false);
  const providers = useQuery({ queryKey: ['providers'], queryFn: api.data.providers });
  const sources = useQuery({ queryKey: ['data', 'sources'], queryFn: api.data.sources });
  const connected = (sources.data ?? []).filter((x) => x.status !== 'not_connected');
  const hasProfile = connected.length > 0;

  const consent = useMutation({
    mutationFn: (granted: boolean) => api.health.consent(id, granted),
    onSuccess: (a, granted) => {
      refresh(a);
      setStep(granted ? (a0?.profileLinked ? 'linked' : 'link') : 'declined');
    },
  });
  const assess = useMutation({
    mutationFn: () => api.health.assess(id),
    onSuccess: (a) => {
      refresh(a);
      replace(`/health/apply/${id}/assessing`);
    },
  });
  const link = useMutation({
    mutationFn: (providerId?: string) => api.health.linkProfile(id, providerId),
    onMutate: () => setStep('connecting'),
    onSuccess: (a) => {
      refresh(a);
      sources.refetch();
      setStep('linked');
    },
    onError: () => setStep('failed'),
  });
  const choose = () => (hasProfile && !addBank ? undefined : provider!);

  if (!app.data) return <Loading title="Your request" error={app.error} />;
  const a = app.data;
  const verified = identity.data?.access === 'full';

  if (step === 'declined')
    return (
      <DetailScreen
        footer={
          <>
            <Button label="Give permission" onPress={() => setStep('consent')} />
            <Button variant="ghost" label="Back to home" onPress={() => replace('/health')} />
          </>
        }
      >
        <Outcome
          Icon={CircleSlash}
          tone="warning"
          title="We can't continue without permission"
          body="We need to read your bank transactions to check what you can afford. Nothing was shared. You can give permission any time."
        />
      </DetailScreen>
    );

  if (step === 'connecting' || assess.isPending)
    return (
      <DetailScreen>
        <Working
          title={assess.isPending ? 'Submitting for approval' : 'Linking your Credit profile'}
          body="This takes a few seconds. Please keep the app open."
        />
      </DetailScreen>
    );

  if (step === 'failed')
    return (
      <DetailScreen
        footer={
          <>
            <Button label="Try again" onPress={() => link.mutate(choose())} />
            <Button variant="outline" label="Choose another bank" onPress={() => setStep('link')} />
          </>
        }
      >
        <Outcome
          Icon={Landmark}
          tone="danger"
          title="We couldn't link your Credit profile"
          body={link.error ? errorMessage(link.error) : 'The bank did not respond.'}
        />
      </DetailScreen>
    );

  if (step === 'linked')
    return (
      <DetailScreen
        footer={
          <>
            <Button
              label="Submit for approval"
              loading={assess.isPending}
              onPress={() => assess.mutate()}
            />
            <Button variant="ghost" label="Back" onPress={() => setStep('link')} />
          </>
        }
      >
        <Outcome
          Icon={ShieldCheck}
          tone="success"
          title="Credit profile linked"
          body="Your TrustLayer Credit profile is now linked to this request. We analyse it, then a TrustLayer officer approves the request."
        />
        {assess.isError && <Banner tone="danger">{errorMessage(assess.error)}</Banner>}
        <Banner tone="info">
          Only this request uses it. You can unlink it any time in Profile.
        </Banner>
      </DetailScreen>
    );

  if (step === 'link') {
    const showBanks = !hasProfile || addBank;
    return (
      <DetailScreen
        title="Apply for financing"
        onBack={() => setStep('consent')}
        footer={
          <Button
            label={showBanks ? 'Connect and link' : 'Link profile and continue'}
            disabled={showBanks && !provider}
            onPress={() => link.mutate(choose())}
          />
        }
      >
        <StepProgress step={3} of={3} label="Credit profile" />
        <Text variant="heading2">
          {hasProfile ? 'Link your Credit profile' : 'Set up your Credit profile'}
        </Text>
        <Text color="textSecondary">
          {hasProfile
            ? 'Healthcare uses your TrustLayer Credit profile to check what you can afford. Linking it is required to apply.'
            : 'You need a TrustLayer Credit profile to apply. Connect the bank that gets your income and we set it up and link it here. Read-only, we never move money.'}
        </Text>
        {sources.isPending ? (
          <SkeletonList rows={2} />
        ) : hasProfile ? (
          <ListGroup>
            <RadioOption
              title="TrustLayer Credit profile"
              detail={`${identity.data?.access === 'full' ? 'Verified' : 'Not verified'} · ${connected.length} ${connected.length === 1 ? 'account' : 'accounts'} connected`}
              selected={!addBank}
              onPress={() => setAddBank(false)}
            />
            <RadioOption
              title="Connect another bank"
              detail="Optional. Adds to your profile"
              selected={addBank}
              onPress={() => setAddBank(true)}
            />
          </ListGroup>
        ) : null}
        {showBanks &&
          (providers.isPending ? (
            <SkeletonList rows={4} />
          ) : (
            <>
              {hasProfile && <SectionTitle>Which bank?</SectionTitle>}
              <ListGroup>
                {(providers.data ?? []).map((p) => (
                  <RadioOption
                    key={p.id}
                    title={p.name}
                    detail={p.kind === 'bank' ? 'Bank' : 'Mobile money'}
                    selected={provider === p.id}
                    onPress={() => setProvider(p.id)}
                  />
                ))}
              </ListGroup>
            </>
          ))}
        <Text variant="small" color="textMuted">
          We analyse your profile for this request and send it for approval. Hospitals never see
          your profile, only the request status.
        </Text>
      </DetailScreen>
    );
  }

  if (step === 'consent')
    return (
      <DetailScreen
        title="Permission"
        onBack={() => setStep('review')}
        footer={
          <>
            <Button
              label="I agree"
              disabled={!agree.read || !agree.share}
              loading={consent.isPending && consent.variables}
              onPress={() => consent.mutate(true)}
            />
            <Button
              variant="ghost"
              label="Not now"
              loading={consent.isPending && !consent.variables}
              onPress={() => consent.mutate(false)}
            />
          </>
        }
      >
        <StepProgress step={2} of={3} label="Permission" />
        <Text variant="heading2">What we look at</Text>
        <Points
          items={[
            'Your TrustLayer Credit profile, linked to this request',
            'Your income and regular spending from your bank',
            'Your verified identity (NIN and BVN)',
            'The bill amount from your hospital',
          ]}
        />
        <Card style={{ gap: 6 }}>
          <Text weight="600">What your hospital sees</Text>
          <Text variant="small" color="textSecondary">
            Your request status and the approved amount. Never your bank details or financial
            history.
          </Text>
        </Card>
        {consent.isError && <Banner tone="danger">{errorMessage(consent.error)}</Banner>}
        <Checkbox
          checked={agree.read}
          onChange={(v) => setAgree((s) => ({ ...s, read: v }))}
          label="TrustLayer may use my Credit profile and bank transactions for this request"
        />
        <Checkbox
          checked={agree.share}
          onChange={(v) => setAgree((s) => ({ ...s, share: v }))}
          label="TrustLayer may share the decision with the financing partner"
        />
      </DetailScreen>
    );

  return (
    <DetailScreen
      title="Review request"
      onBack={back}
      footer={
        verified ? (
          <Button
            label="Continue"
            onPress={() =>
              setStep(!a.consentGiven ? 'consent' : a.profileLinked ? 'linked' : 'link')
            }
          />
        ) : (
          <Button label="Verify identity" onPress={() => go('/identity')} />
        )
      }
    >
      <StepProgress step={1} of={3} label="Check the details" />
      <Text variant="heading2">
        {a.startedBy === 'hospital'
          ? `${a.hospital.name} started a request for you`
          : 'Check your bill'}
      </Text>
      {!verified && (
        <Banner tone="warning" title="Verify your identity first">
          You need full access (NIN and BVN) before we can assess a request.
        </Banner>
      )}
      <Card style={{ gap: 12 }}>
        <KeyValue
          label="Hospital"
          value={a.hospital.branch ? `${a.hospital.name}, ${a.hospital.branch}` : a.hospital.name}
        />
        <KeyValue label="Treatment" value={a.treatmentCategory} />
        <KeyValue label="Bill reference" value={a.reference} mono />
        <KeyValue label="Total bill" value={naira(a.totalBill)} />
        <KeyValue label="Your contribution (estimate)" value={naira(a.contribution)} />
        <KeyValue label="To finance (estimate)" value={naira(a.financed)} />
      </Card>
      <Text variant="small" color="textMuted">
        The final amounts come with your offer. Not right? Contact your hospital before you
        continue.
      </Text>
    </DetailScreen>
  );
}

/** A4 Assessing · A4-a under review · A4-b more information · A4-c declined */
export function AssessingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const s = app.data?.status;
  useEffect(() => {
    if (s === 'approved') replace(`/health/apply/${id}/offer`);
  }, [s, id]);
  if (!app.data || s === 'awaiting_assessment' || s === 'approved')
    return (
      <DetailScreen>
        <Working
          title="Analysing your request"
          body="We read your linked Credit profile for this request only. Then it goes to a TrustLayer officer for approval."
        />
        <View style={{ gap: 12 }}>
          <StepStatus label="Credit profile linked" state="done" />
          <StepStatus label="Analysing what you can afford" state="active" />
          <StepStatus label="Approval by TrustLayer" state="waiting" />
        </View>
      </DetailScreen>
    );
  if (s === 'under_review')
    return (
      <DetailScreen
        footer={
          <>
            <Button label="View request" onPress={() => replace(`/health/applications/${id}`)} />
            <Button variant="ghost" label="Back to home" onPress={() => replace('/health')} />
          </>
        }
      >
        <Outcome
          Icon={Clock}
          tone="info"
          title="Waiting for approval"
          body="Your linked Credit profile has been analysed. A TrustLayer officer approves every request, usually within a working day. We will notify you."
        />
        <View style={{ gap: 12 }}>
          <StepStatus label="Credit profile linked" state="done" />
          <StepStatus label="Affordability analysed" state="done" />
          <StepStatus label="Approval by TrustLayer" state="active" />
        </View>
      </DetailScreen>
    );
  if (s === 'declined')
    return (
      <DetailScreen footer={<Button label="Back to home" onPress={() => replace('/health')} />}>
        <Outcome
          Icon={CircleSlash}
          tone="danger"
          title="We can't offer financing this time"
          body={
            app.data.statusNote ??
            'Your hospital has been told the request was not approved. You can pay them directly.'
          }
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      footer={
        <>
          <Button label="View request" onPress={() => replace(`/health/applications/${id}`)} />
          <Button variant="ghost" label="Back to home" onPress={() => replace('/health')} />
        </>
      }
    >
      <Outcome
        Icon={Clock}
        tone="info"
        title={s === 'more_information' ? 'We need a little more' : 'A person is checking this'}
        body={
          app.data.statusNote ??
          'We will notify you when there is an update. This usually takes less than a working day.'
        }
      />
    </DetailScreen>
  );
}

/** H22 Offer · H22-a Decline offer · H22-b expired */
export function OfferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const refresh = useRefresh();
  const [confirm, setConfirm] = useState(false);
  const respond = useMutation({
    mutationFn: (accept: boolean) => api.health.respondToOffer(id, accept),
    onSuccess: (a, accept) => {
      refresh(a);
      setConfirm(false);
      replace(accept ? `/health/apply/${id}/agreement` : '/health');
    },
  });
  if (!app.data?.offer) return <Loading title="Your offer" error={app.error} />;
  const o = app.data.offer;
  const expired = Date.parse(o.expiresAt) < Date.now();
  return (
    <DetailScreen
      title="Your offer"
      onBack={back}
      footer={
        expired ? (
          <Button label="Contact support" onPress={() => go('/health/support/new')} />
        ) : (
          <>
            <Button
              label="Accept offer"
              loading={respond.isPending && respond.variables}
              onPress={() => respond.mutate(true)}
            />
            <Button variant="ghost" label="Decline" onPress={() => setConfirm(true)} />
          </>
        )
      }
    >
      <HeroCard style={{ gap: 6 }}>
        <Text variant="small" style={{ color: 'rgba(255,255,255,0.75)' }}>
          {`${o.months} monthly payments of`}
        </Text>
        <Text variant="display" style={{ color: '#fff' }}>
          {naira(o.monthly)}
        </Text>
        <Text
          variant="small"
          style={{ color: 'rgba(255,255,255,0.75)' }}
        >{`First payment ${shortDate(o.firstDue)}`}</Text>
      </HeroCard>
      {expired ? (
        <Banner tone="danger" title="This offer has expired">
          Ask your hospital to restart the request, or contact support.
        </Banner>
      ) : (
        <Banner tone="info">{`This offer is open until ${shortDate(o.expiresAt)}.`}</Banner>
      )}
      {respond.isError && <Banner tone="danger">{errorMessage(respond.error)}</Banner>}
      <Card style={{ gap: 12 }}>
        <KeyValue label="Total bill" value={naira(o.totalBill)} />
        <KeyValue label="You pay now" value={naira(o.contribution)} />
        <KeyValue label="Financed" value={naira(o.financed)} />
        <KeyValue label="Fee" value={naira(o.fee)} />
        <KeyValue label="Total you repay" value={naira(o.totalRepay)} />
        <KeyValue label="Late payment" value={o.lateFee} />
      </Card>
      <Schedule items={o.schedule} />
      <Text variant="small" color="textMuted">
        Your hospital is paid directly once you sign and pay your contribution. You never handle the
        financed amount.
      </Text>
      <ConfirmSheet
        visible={confirm}
        Icon={CircleSlash}
        tone="warning"
        title="Decline this offer?"
        body="Your hospital will be told you declined. You would need to pay them directly."
        onClose={() => setConfirm(false)}
      >
        <Button
          variant="danger"
          label="Decline offer"
          loading={respond.isPending}
          onPress={() => respond.mutate(false)}
        />
        <Button variant="outline" label="Keep offer" onPress={() => setConfirm(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** H5 Agreement · H5-a signed */
export function AgreementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const refresh = useRefresh();
  const [ok, setOk] = useState(false);
  const stepUp = useStepUp();
  const sign = useMutation({
    mutationFn: () => api.health.acceptAgreement(id),
    onSuccess: (a) => refresh(a),
  });
  if (!app.data?.offer) return <Loading title="Agreement" error={app.error} />;
  const o = app.data.offer;
  if (sign.isSuccess)
    return (
      <DetailScreen
        footer={
          <Button
            label={`Pay ${naira(o.contribution)} now`}
            onPress={() => replace(`/health/apply/${id}/deposit`)}
          />
        }
      >
        <Outcome
          Icon={CheckCircle2}
          tone="success"
          title="Agreement signed"
          body="A copy is saved in your request. Next, pay your contribution so we can pay your hospital."
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title="Financing agreement"
      onBack={back}
      footer={
        <Button
          label="Sign agreement"
          disabled={!ok}
          loading={sign.isPending}
          onPress={async () => {
            if (
              await stepUp.confirm(
                'Accept a financing agreement',
                `${app.data!.hospital.name} · ${app.data!.reference}`,
              )
            )
              sign.mutate();
          }}
        />
      }
    >
      {stepUp.sheet}
      {sign.isError && <Banner tone="danger">{errorMessage(sign.error)}</Banner>}
      <Text variant="small" color="textMuted">{`Version ${o.agreementVersion}`}</Text>
      <Card style={{ gap: 10 }}>
        <Text weight="600">The key terms</Text>
        <Points
          items={[
            `You repay ${naira(o.totalRepay)} in ${o.months} monthly payments of ${naira(o.monthly)}.`,
            `The first payment is due ${shortDate(o.firstDue)}.`,
            `Late payment: ${o.lateFee}.`,
            'You can repay early at any time with no extra charge.',
            'Your hospital receives the financed amount directly.',
          ]}
        />
      </Card>
      {sign.isError && <Banner tone="danger">{errorMessage(sign.error)}</Banner>}
      <Checkbox
        checked={ok}
        onChange={setOk}
        label="I have read the agreement and accept its terms"
      />
    </DetailScreen>
  );
}

/** H3 Request details · H3-a timeline · H3-b more information · H3-c cancel · H3-d plan · H3-e cancelled · H3-f declined */
export function ApplicationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApplication(id);
  const refresh = useRefresh();
  const [info, setInfo] = useState('');
  const [cancel, setCancel] = useState(false);
  const send = useMutation({
    mutationFn: () => api.health.sendInfo(id, info.trim()),
    onSuccess: (a) => (refresh(a), setInfo('')),
  });
  const stop = useMutation({
    mutationFn: () => api.health.cancel(id),
    onSuccess: (a) => (refresh(a), setCancel(false)),
  });
  if (!app.data) return <Loading title="Request" error={app.error} />;
  const a = app.data;
  const canCancel = [
    'awaiting_patient_consent',
    'awaiting_assessment',
    'under_review',
    'more_information',
    'approved',
    'awaiting_agreement',
    'awaiting_deposit',
  ].includes(a.status);
  const next = nextStepHref(a);
  const steps: Array<[string, boolean]> = [
    ['Request started', true],
    ['Permission given', a.consentGiven],
    ['Assessed', !!a.offer],
    ['Agreement signed', !!a.agreementAcceptedAt],
    ['Contribution paid', a.deposit?.status === 'confirmed'],
    ['Hospital paid', !!a.settledAt],
  ];
  const firstOpen = steps.findIndex(([, d]) => !d);
  return (
    <DetailScreen
      title={a.reference}
      onBack={back}
      footer={
        next !== `/health/applications/${a.id}` ? (
          <Button label="Continue" onPress={() => go(next)} />
        ) : a.plan && a.plan.outstanding > 0 ? (
          <Button label="Make a payment" onPress={() => go(`/health/pay?app=${a.id}`)} />
        ) : undefined
      }
    >
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconCircle Icon={Building2} size={40} />
          <View style={{ flex: 1 }}>
            <Text weight="600">{a.hospital.name}</Text>
            <Text variant="small" color="textMuted">
              {a.treatmentCategory}
            </Text>
          </View>
          <StatusPill status={a.status} />
        </View>
        {a.statusNote && (
          <Text variant="small" color="textSecondary">
            {a.statusNote}
          </Text>
        )}
      </Card>
      {a.status === 'more_information' && (
        <Card style={{ gap: 10 }}>
          <Text weight="600">Send what we asked for</Text>
          <TextField label="Your reply" multiline value={info} onChangeText={setInfo} />
          {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
          <Button
            label="Send"
            disabled={!info.trim()}
            loading={send.isPending}
            onPress={() => send.mutate()}
          />
        </Card>
      )}
      {a.plan ? (
        <>
          <Card style={{ gap: 12 }}>
            <KeyValue label="Paid so far" value={naira(a.plan.paid)} />
            <KeyValue label="Left to pay" value={naira(a.plan.outstanding)} />
            <KeyValue label="Hospital paid" value={a.settledAt ? shortDate(a.settledAt) : '—'} />
          </Card>
          <Schedule items={a.plan.instalments} />
        </>
      ) : (
        <Card style={{ gap: 12 }}>
          <KeyValue label="Total bill" value={naira(a.totalBill)} />
          <KeyValue
            label="Your contribution"
            value={naira(a.offer?.contribution ?? a.contribution)}
          />
          <KeyValue label="Financed" value={naira(a.offer?.financed ?? a.financed)} />
          <KeyValue label="Started" value={shortDate(a.createdAt)} />
        </Card>
      )}
      {!['cancelled', 'declined'].includes(a.status) && (
        <>
          <SectionTitle>Progress</SectionTitle>
          <View style={{ gap: 12 }}>
            {steps.map(([label, done], i) => (
              <StepStatus
                key={label}
                label={label}
                state={done ? 'done' : i === firstOpen ? 'active' : 'waiting'}
              />
            ))}
          </View>
        </>
      )}
      <ListGroup>
        <Row
          left={<IconCircle Icon={ShieldCheck} size={34} />}
          title="What your hospital sees"
          detail="Status and approved amount only"
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={Search} size={34} />}
          title="Get help with this request"
          onPress={() => go(`/health/support/new?app=${a.id}`)}
        />
        {canCancel && (
          <Row
            left={<IconCircle Icon={CircleSlash} size={34} />}
            title="Cancel request"
            destructive
            onPress={() => setCancel(true)}
          />
        )}
      </ListGroup>
      <ConfirmSheet
        visible={cancel}
        Icon={CircleSlash}
        tone="danger"
        title="Cancel this request?"
        body="Your hospital will be told. You can't undo this; a new request would be needed."
        onClose={() => setCancel(false)}
      >
        {stop.isError && <Banner tone="danger">{errorMessage(stop.error)}</Banner>}
        <Button
          variant="danger"
          label="Cancel request"
          loading={stop.isPending}
          onPress={() => stop.mutate()}
        />
        <Button variant="outline" label="Keep request" onPress={() => setCancel(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}
