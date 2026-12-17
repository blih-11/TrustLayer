import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CreditCard,
  IdCard,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react-native';
import type { IdentityStatus, NinLookupResponse } from '@trustlayer/types';
import { api, ApiRequestError, errorMessage } from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Banner,
  Button,
  Card,
  Checkbox,
  CodeInput,
  IconBadge,
  IconCircle,
  KeyValue,
  ListGroup,
  Pill,
  Row,
  Text,
  TextField,
  useTheme,
} from '@trustlayer/ui-native';

const header = 'Verify your identity';
const back = () => router.back();
const home = () => router.replace('/');

/** Shared state between the identity steps (lives for one run of the flow). */
let lookup: NinLookupResponse | null = null;
let bvnPhone = '';

/** Sends 5xx and network failures to the "service unavailable" screen. */
function handleServiceError(e: unknown) {
  if (!(e instanceof ApiRequestError) || e.status >= 500) router.push('/identity/unavailable');
}

function AccessCard({ title, items, full }: { title: string; items: string[]; full?: boolean }) {
  const t = useTheme();
  return (
    <Card
      style={{
        gap: 8,
        borderColor: full ? t.color.brandAccent : t.color.borderSubtle,
        backgroundColor: full ? t.color.brandAccentSubtle : t.color.surfacePrimary,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {full ? (
          <ShieldCheck color={t.color.brandAccent} size={18} />
        ) : (
          <Lock color={t.color.textMuted} size={18} />
        )}
        <Text weight="600">{title}</Text>
      </View>
      {items.map((i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Check color={full ? t.color.brandAccent : t.color.textMuted} size={14} />
          <Text variant="small" color="textSecondary">
            {i}
          </Text>
        </View>
      ))}
    </Card>
  );
}

/** ID1 / HID1 Why we ask */
export function IdentityWhyScreen() {
  const [agreed, setAgreed] = useState(false);
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      step={{ step: 1, of: 4, label: 'Why we ask' }}
      title="Unlock full access"
      subtitle="We need your NIN and your BVN. Until both are verified you have basic access."
      footer={
        <>
          <Button
            label="Continue"
            disabled={!agreed}
            onPress={() => router.push('/identity/nin')}
          />
          <Button variant="outline" label="Do this later" onPress={home} />
        </>
      }
    >
      <AccessCard
        title="Basic access"
        items={[
          'Create and edit your profile',
          'Add accounts and documents',
          'See your activity summary',
        ]}
      />
      <AccessCard
        full
        title="Full access"
        items={[
          'Run an analysis or apply for financing',
          'Share with a lender or hospital you choose',
          'Use your financial identity',
        ]}
      />
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label="I agree to Trustlayer checking my NIN and BVN with the official verification services, only to confirm who I am. This does not give Trustlayer access to any bank account."
      />
    </AuthScaffold>
  );
}

function ElevenDigits({
  label,
  value,
  onChange,
  error,
  helper,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  helper: string;
}) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, 11))}
      keyboardType="number-pad"
      placeholder="000 0000 0000"
      maxLength={11}
      error={error}
      helper={helper}
      trailing={
        <Text variant="identifier" color={value.length === 11 ? 'brandAccent' : 'textMuted'}>
          {value.length} of 11
        </Text>
      }
      autoFocus
    />
  );
}

/** ID2 NIN · ID2-a NIN not found */
export function NinScreen() {
  const [nin, setNin] = useState('');
  const check = useMutation({
    mutationFn: () => api.identity.lookupNin(nin),
    onSuccess: (r) => {
      lookup = r;
      router.push('/identity/confirm');
    },
    onError: handleServiceError,
  });
  const notFound = check.error instanceof ApiRequestError && check.error.status === 404;
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      step={{ step: 2, of: 4, label: 'NIN' }}
      title="Enter your NIN"
      subtitle="Your National Identification Number has 11 digits. We check it with NIMC."
      footer={
        <>
          <Button
            label="Verify NIN"
            disabled={nin.length !== 11}
            loading={check.isPending}
            onPress={() => check.mutate()}
          />
          {notFound && (
            <Button
              variant="outline"
              label="I do not have my NIN"
              onPress={() => router.push('/support')}
            />
          )}
        </>
      }
    >
      {notFound && <Banner tone="danger">{errorMessage(check.error)}</Banner>}
      <ElevenDigits
        label="National Identification Number (NIN)"
        value={nin}
        onChange={(v) => {
          setNin(v);
          check.reset();
        }}
        error={notFound ? 'Not found' : null}
        helper="Dial *346# on the phone linked to your NIN to get it."
      />
    </AuthScaffold>
  );
}

/** ID3 Confirm NIN details */
export function ConfirmNinScreen() {
  const confirm = useMutation({
    mutationFn: (yes: boolean) => api.identity.confirmNin(yes),
    onSuccess: (_s, yes) => router.replace(yes ? '/identity/bvn' : '/identity/review'),
    onError: handleServiceError,
  });
  if (!lookup) return null;
  const dob = new Date(lookup.dateOfBirth).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      step={{ step: 2, of: 4, label: 'NIN' }}
      title="Is this you?"
      subtitle="This is what NIMC returned. Part of each detail is hidden for your safety."
      footer={
        <>
          <Button
            label="Yes, this is me"
            loading={confirm.isPending && confirm.variables}
            onPress={() => confirm.mutate(true)}
          />
          <Button variant="outline" label="This is not me" onPress={() => confirm.mutate(false)} />
        </>
      }
    >
      <Card style={{ paddingVertical: 4 }}>
        <KeyValue label="Name" value={lookup.name} mono />
        <KeyValue label="Date of birth" value={dob} mono />
        <KeyValue label="Phone" value={lookup.phoneMasked} mono />
      </Card>
    </AuthScaffold>
  );
}

/** ID4 BVN */
export function BvnScreen() {
  const [bvn, setBvn] = useState('');
  const start = useMutation({
    mutationFn: () => api.identity.startBvn(bvn),
    onSuccess: (r) => {
      bvnPhone = r.phoneMasked;
      router.push('/identity/bvn-code');
    },
    onError: handleServiceError,
  });
  const notFound = start.error instanceof ApiRequestError && start.error.status === 404;
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      step={{ step: 3, of: 4, label: 'BVN' }}
      title="Enter your BVN"
      subtitle="Your Bank Verification Number has 11 digits. We use it only to confirm who you are, never to open or read your bank accounts. We will send a code to the phone linked to it."
      footer={
        <Button
          label="Verify BVN"
          disabled={bvn.length !== 11}
          loading={start.isPending}
          onPress={() => start.mutate()}
        />
      }
    >
      {notFound && <Banner tone="danger">{errorMessage(start.error)}</Banner>}
      <ElevenDigits
        label="Bank Verification Number (BVN)"
        value={bvn}
        onChange={(v) => {
          setBvn(v);
          start.reset();
        }}
        error={notFound ? 'Not found' : null}
        helper="Dial *565*0# on the phone linked to your BVN to get it."
      />
    </AuthScaffold>
  );
}

/** ID5 BVN code · ID5-a Wrong code */
export function BvnCodeScreen() {
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const [failures, setFailures] = useState(0);
  const attempts = Math.max(0, 3 - failures);
  const verify = useMutation({
    mutationFn: () => api.identity.verifyBvn(code),
    onSuccess: (s: IdentityStatus) => {
      qc.setQueryData(['identity'], s);
      router.replace(s.access === 'full' ? '/identity/verified' : '/identity/review');
    },
    onError: (e) => {
      if (e instanceof ApiRequestError && e.status === 400) {
        setFailures((f) => f + 1);
        setCode('');
      }
      handleServiceError(e);
    },
  });
  const wrong = verify.error instanceof ApiRequestError && verify.error.status === 400;
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      step={{ step: 3, of: 4, label: 'BVN' }}
      title="Enter the code"
      subtitle={`We sent a 6-digit code to the phone linked to your BVN (${bvnPhone}).`}
      footer={
        <>
          <Button
            label="Confirm"
            disabled={code.length < 6}
            loading={verify.isPending}
            onPress={() => verify.mutate()}
          />
          <Button variant="outline" label="Resend code" onPress={() => router.back()} />
        </>
      }
    >
      {wrong && (
        <Banner tone="danger">{`That code is not right. ${attempts} ${attempts === 1 ? 'attempt' : 'attempts'} left.`}</Banner>
      )}
      <CodeInput value={code} onChange={setCode} error={wrong && code.length === 0} />
    </AuthScaffold>
  );
}

/** ID6 / HID6 Verified */
export function IdentityVerifiedScreen() {
  return (
    <AuthScaffold
      step={{ step: 4, of: 4, label: 'Verified' }}
      footer={<Button label="Go to my home" onPress={home} />}
    >
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
        <IconBadge Icon={ShieldCheck} tone="success" />
        <Text variant="heading2" style={{ textAlign: 'center' }}>
          Full access unlocked
        </Text>
        <Text color="textSecondary" style={{ textAlign: 'center' }}>
          Your NIN and BVN are verified. Bank accounts are only connected when you link each one
          yourself.
        </Text>
      </View>
      <ListGroup>
        <Row
          left={<IconCircle Icon={IdCard} size={34} />}
          title="NIN"
          detail="Verified with NIMC"
          right={<Pill label="Verified" tone="success" />}
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={CreditCard} size={34} />}
          title="BVN"
          detail="Verified with your bank"
          right={<Pill label="Verified" tone="success" />}
          chevron={false}
        />
      </ListGroup>
    </AuthScaffold>
  );
}

/** ID7 Pending review */
export function IdentityReviewScreen() {
  return (
    <AuthScaffold footer={<Button variant="outline" label="Back to home" onPress={home} />}>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
        <IconBadge Icon={RefreshCw} tone="success" />
        <Text variant="heading2" style={{ textAlign: 'center' }}>
          We are checking your details
        </Text>
        <Text color="textSecondary" style={{ textAlign: 'center' }}>
          The name on your BVN is slightly different from your NIN, so a person is taking a look.
          This usually takes 1 to 2 working days.
        </Text>
      </View>
      <Card style={{ paddingVertical: 4 }}>
        <KeyValue label="NIN" value="Verified" mono />
        <KeyValue label="BVN" value="Under review" mono />
        <KeyValue label="Access" value="Basic" mono />
      </Card>
    </AuthScaffold>
  );
}

/** ID8 Service unavailable */
export function IdentityUnavailableScreen() {
  const ref = `VF-${String(Date.now()).slice(-4)}`;
  return (
    <AuthScaffold
      onBack={back}
      headerTitle={header}
      footer={
        <>
          <Button label="Try again" onPress={back} />
          <Button variant="outline" label="Do this later" onPress={home} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
        <IconBadge Icon={ShieldAlert} tone="warning" />
        <Text variant="heading2" style={{ textAlign: 'center' }}>
          Verification is temporarily unavailable
        </Text>
        <Text color="textSecondary" style={{ textAlign: 'center' }}>
          We could not reach the verification service. Nothing was saved. Please try again in a few
          minutes.
        </Text>
      </View>
      <Banner tone="info">{`Reference ${ref}. If this keeps happening, contact support.`}</Banner>
    </AuthScaffold>
  );
}
