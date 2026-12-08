import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Landmark, Link2, Plus } from 'lucide-react-native';
import { api, errorMessage, useAuthFlow, useSession } from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Banner,
  Button,
  IconCircle,
  ListGroup,
  Row,
  Text,
  TextField,
  ToggleRow,
} from '@trustlayer/ui-native';
import { isEmail } from './contact';
import { stepFor } from './steps';

function useEnrollHealth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.me.enroll('health'),
    onSuccess: (data) => {
      qc.setQueryData(['enrollments'], data);
      router.replace('/health');
    },
  });
}

/** H4 Basic details: name only; identity is verified later, only when applying. */
export function BasicDetailsScreen() {
  const { invite } = useAuthFlow();
  const setFirstName = useSession((s) => s.setFirstName);
  const enroll = useEnrollHealth();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const valid = first.trim() && last.trim() && (!email || isEmail(email));

  const save = useMutation({
    mutationFn: () => api.me.updateProfile({ firstName: first.trim(), lastName: last.trim() }),
    onSuccess: async (p) => {
      await setFirstName(p.firstName);
      if (invite) router.push('/onboarding/health/consent');
      else enroll.mutate();
    },
  });

  return (
    <AuthScaffold
      onBack={() => router.back()}
      step={stepFor('health', 'details')}
      title="Tell us who you are"
      subtitle="Just your name for now. You verify your identity later, only if you apply for financing."
      footer={
        <Button
          variant="primary"
          label="Create my account"
          disabled={!valid}
          loading={save.isPending || enroll.isPending}
          onPress={() => save.mutate()}
        />
      }
    >
      {(save.isError || enroll.isError) && (
        <Banner tone="danger">{errorMessage(save.error ?? enroll.error)}</Banner>
      )}
      <TextField
        label="First name"
        value={first}
        onChangeText={setFirst}
        autoComplete="given-name"
        textContentType="givenName"
        helper="As you want us to address you"
        autoFocus
      />
      <TextField
        label="Last name"
        value={last}
        onChangeText={setLast}
        autoComplete="family-name"
        textContentType="familyName"
      />
      <TextField
        label="Email address (optional)"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        placeholder="name@company.com"
        helper="For receipts and security alerts"
        error={email && !isEmail(email) ? 'Enter a valid email address' : null}
      />
    </AuthScaffold>
  );
}

/** H4-a Consent to share data (arrived from a hospital link) */
export function HealthConsentScreen() {
  const { invite } = useAuthFlow();
  const hospital = invite?.hospital ?? 'Your hospital';
  const enroll = useEnrollHealth();
  const [bank, setBank] = useState(true);
  const [bill, setBill] = useState(true);
  const allow = useMutation({
    mutationFn: async () => {
      if (bank) await api.consents.update('bank_transactions', true);
    },
    onSuccess: () => enroll.mutate(),
  });
  return (
    <AuthScaffold
      title="Before we continue"
      subtitle="To assess a financing request, TrustLayer needs to read the information below. You stay in control and can withdraw at any time."
      footer={
        <>
          <Button
            variant="primary"
            label="Allow and continue"
            loading={allow.isPending || enroll.isPending}
            onPress={() => allow.mutate()}
          />
          <Button
            variant="ghost"
            label="Not now"
            onPress={() => router.push('/onboarding/health/declined')}
          />
        </>
      }
    >
      {allow.isError && <Banner tone="danger">{errorMessage(allow.error)}</Banner>}
      <Text variant="heading4">What we will read</Text>
      <ListGroup>
        <ToggleRow
          title="Identity details"
          detail="Needed to confirm it is you"
          value
          disabled
          onChange={() => {}}
        />
        <ToggleRow
          title="Bank transactions"
          detail="Read-only, last 6 months"
          value={bank}
          onChange={setBank}
        />
        <ToggleRow
          title="Hospital bill"
          detail={`From ${hospital}`}
          value={bill}
          onChange={setBill}
        />
      </ListGroup>
      <Text variant="heading4">Who sees it</Text>
      <ListGroup>
        <Row
          left={<IconCircle Icon={Building2} size={34} />}
          title={hospital}
          detail="Sees the decision and amount only"
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={Plus} size={34} />}
          title="TrustLayer"
          detail="Runs the assessment, never sells data"
          chevron={false}
        />
      </ListGroup>
      <Text variant="small" color="textMuted">
        You can change this any time in Profile, under Your data and privacy.
      </Text>
    </AuthScaffold>
  );
}

/** H4-b Consent declined */
export function HealthConsentDeclinedScreen() {
  const enroll = useEnrollHealth();
  return (
    <AuthScaffold
      title="Nothing was shared"
      subtitle="We cannot assess a financing request without reading this information. You can change your mind at any time."
      footer={
        <>
          <Button variant="primary" label="Review permissions" onPress={() => router.back()} />
          <Button
            variant="ghost"
            label="Go to home"
            loading={enroll.isPending}
            onPress={() => enroll.mutate()}
          />
        </>
      }
    >
      <ListGroup>
        <Row
          left={<IconCircle Icon={Landmark} size={34} />}
          title="No data was read"
          detail="Your bank and ID stay private"
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={Link2} size={34} />}
          title="Request saved for 7 days"
          detail="Allow access to continue it"
          chevron={false}
        />
      </ListGroup>
      <View />
    </AuthScaffold>
  );
}
