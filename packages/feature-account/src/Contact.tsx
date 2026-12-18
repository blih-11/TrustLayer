import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { Contact } from '@trustlayer/types';
import { api, errorMessage, useAuthFlow } from '@trustlayer/mobile-core';
import {
  AuthScaffold,
  Banner,
  Button,
  Logo,
  Segmented,
  Text,
  TextField,
} from '@trustlayer/ui-native';
import { isEmail, toE164 } from './contact';
import { stepFor } from './steps';
import { PasswordChecks, passwordOk } from './Password';

const copy = {
  signUp: {
    title: 'Create your account',
    subtitle: 'We will send a 6-digit code to confirm it is you.',
    action: 'Continue',
  },
  signIn: {
    title: 'Welcome back',
    subtitle: 'Sign in to continue. We will send you a code.',
    action: 'Send code',
  },
  resetPassword: {
    title: 'Reset your password',
    subtitle:
      'Enter the email or phone linked to your account. If it matches, we will send a code.',
    action: 'Send reset code',
  },
  resetPin: {
    title: 'Reset your PIN',
    subtitle:
      'Enter the phone or email linked to your account. If it matches, we will send a code.',
    action: 'Send reset code',
  },
};

/** I2 Create account · P2 Phone · SI1/SI3 Sign in · F1/HF1 Forgot PIN */
export function ContactScreen() {
  const { intent, space, setContact } = useAuthFlow();
  // Healthcare is phone-first; Credit offers phone or email.
  const [mode, setMode] = useState<'phone' | 'email'>(space === 'health' ? 'phone' : 'email');
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [password, setPassword] = useState('');
  const c = copy[intent];
  // Credit sign-up sets a password too (I2); Healthcare stays phone and code only.
  const withPassword = intent === 'signUp' && space === 'credit';

  const contact: Contact | null =
    mode === 'phone'
      ? (() => {
          const p = toE164(value);
          return p ? { phone: p } : null;
        })()
      : isEmail(value)
        ? { email: value.trim().toLowerCase() }
        : null;

  const send = useMutation({
    mutationFn: (body: Contact) =>
      intent === 'resetPassword'
        ? api.auth.forgotPassword(body)
        : api.auth.register(withPassword ? { ...body, password } : body),
    onSuccess: (_d, body) => {
      setContact(body);
      router.push('/auth/code');
    },
  });

  const fieldError =
    touched && !contact
      ? mode === 'phone'
        ? 'Enter a Nigerian mobile number, e.g. 0801 234 5678'
        : 'Enter a valid email address'
      : null;

  return (
    <AuthScaffold
      look={intent === 'signUp' && space === 'credit' ? 'form' : 'auth'}
      onBack={() => router.back()}
      step={intent === 'signUp' ? stepFor(space, 'contact') : undefined}
      footer={
        <>
          <Button
            variant="primary"
            label={c.action}
            disabled={!contact || (withPassword && !passwordOk(password))}
            loading={send.isPending}
            onPress={() => contact && send.mutate(contact)}
          />
          {intent === 'signIn' && space === 'credit' && (
            <Button
              variant="ghost"
              label="Use password instead"
              onPress={() => router.replace('/auth/sign-in')}
            />
          )}
          {intent === 'signIn' && (
            <Button
              variant="ghost"
              label="Forgot PIN?"
              onPress={() => {
                useAuthFlow.getState().start('resetPin', space);
                router.replace('/auth/contact');
              }}
            />
          )}
          {intent === 'resetPassword' && (
            <Button
              variant="ghost"
              label="Back to sign in"
              onPress={() => router.replace('/auth/sign-in')}
            />
          )}
          {intent === 'signUp' && (
            <Button
              variant="ghost"
              label="I already have an account"
              onPress={() => {
                useAuthFlow.getState().start('signIn', space);
                router.replace(space === 'credit' ? '/auth/sign-in' : '/auth/contact');
              }}
            />
          )}
        </>
      }
    >
      {intent === 'signIn' && <Logo />}
      <View style={{ gap: 8 }}>
        <Text variant="heading2">{c.title}</Text>
        <Text color="textSecondary">{c.subtitle}</Text>
      </View>
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <Segmented
        options={[
          { value: 'phone', label: 'Phone' },
          { value: 'email', label: 'Email' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setValue('');
          setTouched(false);
        }}
      />
      {mode === 'phone' ? (
        <TextField
          key="phone"
          label="Phone number"
          placeholder="0801 234 5678"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          value={value}
          onChangeText={setValue}
          onBlur={() => setTouched(true)}
          error={fieldError}
          helper="Used only to verify you and send updates"
          autoFocus
        />
      ) : (
        <TextField
          key="email"
          label="Email address"
          placeholder="adaeze@company.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          value={value}
          onChangeText={setValue}
          onBlur={() => setTouched(true)}
          error={fieldError}
          helper={intent === 'signUp' ? 'We send security alerts here' : undefined}
          autoFocus
        />
      )}
      {intent === 'signUp' && (
        <Text variant="small" color="textMuted">
          By continuing you agree to the Terms of Use and acknowledge the Privacy Notice.
        </Text>
      )}
      {withPassword && (
        <>
          <TextField
            key="password"
            label="Password"
            secure
            autoComplete="new-password"
            textContentType="newPassword"
            value={password}
            onChangeText={setPassword}
            helper="Use a password you do not use elsewhere"
          />
          <PasswordChecks value={password} />
        </>
      )}
    </AuthScaffold>
  );
}
