import { useState } from 'react';
import { Modal, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Circle, KeyRound } from 'lucide-react-native';
import type { Contact } from '@trustlayer/types';
import { api, errorMessage, useAuthFlow } from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Banner,
  Button,
  Logo,
  Outcome,
  Text,
  TextField,
  useTheme,
} from '@trustlayer/ui-native';
import { isEmail, toE164 } from './contact';
import { PinEntry } from './PinEntry';

/** Turns "email or phone" input into a contact, or null if it is neither. */
export function parseIdentifier(v: string): Contact | null {
  if (isEmail(v)) return { email: v.trim().toLowerCase() };
  const p = toE164(v);
  return p ? { phone: p } : null;
}

export const passwordChecks = (pw: string) => [
  { label: 'At least 10 characters', ok: pw.length >= 10 },
  { label: 'Includes a number', ok: /\d/.test(pw) },
  { label: 'Includes a symbol', ok: /[^A-Za-z0-9]/.test(pw) },
];
export const passwordOk = (pw: string) => passwordChecks(pw).every((c) => c.ok);

/** "PASSWORD CHECKS" list under a new password field. */
export function PasswordChecks({ value }: { value: string }) {
  const t = useTheme();
  // Figma I2: a soft panel; met rules get a green dot, open ones a dash.
  return (
    <View
      style={{
        gap: 8,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: t.color.borderSubtle,
        backgroundColor: t.color.backgroundSecondary,
      }}
    >
      <Text variant="caption" color="textMuted" weight="600" style={{ letterSpacing: 1 }}>
        PASSWORD CHECKS
      </Text>
      {passwordChecks(value).map((c) => (
        <View
          key={c.label}
          accessibilityLabel={`${c.label}: ${c.ok ? 'met' : 'not yet'}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <View style={{ width: 10, alignItems: 'center' }}>
            {c.ok ? (
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: t.color.statusSuccess,
                }}
              />
            ) : (
              <View style={{ width: 8, height: 1.5, backgroundColor: t.color.textMuted }} />
            )}
          </View>
          <Text variant="small" color={c.ok ? 'textPrimary' : 'textSecondary'}>
            {c.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** SI1 Sign in · SI2 Wrong credentials (Credit: email or phone with password) */
export function PasswordSignInScreen() {
  const { verified, setContact } = useAuthFlow();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const contact = parseIdentifier(id);
  const login = useMutation({
    mutationFn: () => api.auth.passwordLogin({ ...contact!, password: pw }),
    onSuccess: (r) => {
      setContact(contact!);
      verified(r.setupToken, Boolean(r.hasPin));
      useAuthFlow.setState({ intent: r.hasPin ? 'signIn' : 'signUp' });
      router.replace(r.hasPin ? '/auth/device-pin' : '/auth/create-pin');
    },
  });
  const wrong = login.isError;
  const go = (intent: 'signIn' | 'signUp' | 'resetPassword') => {
    useAuthFlow.getState().start(intent, 'credit');
    router.push(intent === 'signUp' ? '/start' : '/auth/contact');
  };

  return (
    <AuthScaffold
      footer={
        <>
          <Button
            label="Sign in"
            disabled={!contact || !pw}
            loading={login.isPending}
            onPress={() => login.mutate()}
          />
          <Button variant="ghost" label="Sign in with a code" onPress={() => go('signIn')} />
          <Button
            variant="ghost"
            label="New to Trustlayer? Create account"
            onPress={() => go('signUp')}
          />
        </>
      }
    >
      <Logo />
      <View style={{ gap: 8 }}>
        <Text variant="heading2">Welcome back</Text>
        <Text color="textSecondary">Sign in to continue.</Text>
      </View>
      {wrong && (
        <Banner tone="danger" title={errorMessage(login.error)}>
          Check your details and try again.
        </Banner>
      )}
      <TextField
        label="Email or phone"
        placeholder="adaeze@company.com"
        autoCapitalize="none"
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        value={id}
        onChangeText={(v) => {
          setId(v);
          login.reset();
        }}
        error={id.length > 3 && !contact ? 'Enter an email or a Nigerian mobile number' : null}
      />
      <TextField
        label="Password"
        placeholder="Enter password"
        secure
        autoComplete="current-password"
        textContentType="password"
        value={pw}
        onChangeText={(v) => {
          setPw(v);
          login.reset();
        }}
        error={wrong ? 'Check your password' : null}
        onSubmitEditing={() => contact && pw && login.mutate()}
      />
      <Button variant="ghost" label="Forgot password?" onPress={() => go('resetPassword')} />
    </AuthScaffold>
  );
}

/** F3 New password · F6 Passwords do not match */
export function NewPasswordScreen() {
  const { setupToken } = useAuthFlow();
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const mismatch = again.length > 0 && again !== pw;
  const save = useMutation({
    mutationFn: () => api.auth.resetPassword({ setupToken: setupToken!, password: pw }),
    onSuccess: () => {
      useAuthFlow.getState().reset();
      router.replace('/auth/password-updated');
    },
  });
  return (
    <AuthScaffold
      onBack={() => router.back()}
      footer={
        <Button
          label="Update password"
          disabled={!passwordOk(pw) || again !== pw || !setupToken}
          loading={save.isPending}
          onPress={() => save.mutate()}
        />
      }
    >
      <View style={{ gap: 8 }}>
        <Text variant="heading2">Create a new password</Text>
        <Text color="textSecondary">Use a password you do not use elsewhere.</Text>
      </View>
      {!setupToken && (
        <Banner tone="warning">This reset has expired. Go back and request a new code.</Banner>
      )}
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <TextField
        label="New password"
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        value={pw}
        onChangeText={setPw}
        helper="At least 10 characters"
      />
      <TextField
        label="Confirm new password"
        placeholder="Re-enter password"
        secure
        autoComplete="new-password"
        value={again}
        onChangeText={setAgain}
        error={mismatch ? 'Passwords do not match' : null}
        helper="Must match"
      />
      <PasswordChecks value={pw} />
    </AuthScaffold>
  );
}

/** F4 Password updated */
export function PasswordUpdatedScreen() {
  return (
    <AuthScaffold
      centered
      footer={<Button label="Sign in" onPress={() => router.replace('/auth/sign-in')} />}
    >
      <Outcome
        Icon={KeyRound}
        tone="success"
        title="Password updated"
        body="You can now sign in. For your security we signed you out of other devices."
      />
    </AuthScaffold>
  );
}

type StepUpRequest = { action: string; detail?: string; resolve: (ok: boolean) => void };

/**
 * X1 / HX1 Step-up confirmation: a sensitive action asks for the PIN first.
 * const { confirm, sheet } = useStepUp();  if (await confirm('Accept a financing agreement')) ...
 */
export function useStepUp() {
  const [req, setReq] = useState<StepUpRequest | null>(null);
  const confirm = (action: string, detail?: string) =>
    new Promise<boolean>((resolve) => setReq({ action, detail, resolve }));
  const close = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  const sheet = (
    <Modal visible={!!req} animationType="slide" onRequestClose={() => close(false)}>
      {req && (
        <PinEntry
          onBack={() => close(false)}
          above={
            <View style={{ gap: 4 }}>
              <Text variant="caption" color="textMuted" weight="600">
                YOU ARE ABOUT TO
              </Text>
              <Text variant="heading3">{req.action}</Text>
              {req.detail && <Text color="textSecondary">{req.detail}</Text>}
            </View>
          }
          title="Enter your PIN to confirm"
          onComplete={async (pin) => {
            try {
              await api.auth.stepUp(pin);
              close(true);
            } catch (e) {
              return errorMessage(e);
            }
          }}
        />
      )}
    </Modal>
  );
  return { confirm, sheet };
}
