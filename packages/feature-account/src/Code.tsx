import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { api, ApiRequestError, errorMessage, useAuthFlow } from '@trustlayer/mobile-core';
import { AuthScaffold, Banner, Button, CodeInput, Text } from '@trustlayer/ui-native';
import { maskContact } from './contact';
import { stepFor } from './steps';

const RESEND_SECONDS = 60;

/** P3 Code · S1 Wrong code · SI7 New device · F2/HF2 Reset code · F5/HSI3 Code expired */
export function CodeScreen() {
  const { intent, space, contact, verified } = useAuthFlow();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const verify = useMutation({
    mutationFn: (c: string) => api.auth.verify({ ...contact!, code: c }),
    onSuccess: (r) => {
      verified(r.setupToken, Boolean(r.hasPin));
      if (intent === 'resetPin') return router.replace('/auth/create-pin');
      if (intent === 'resetPassword') return router.replace('/auth/new-password');
      // Existing account on this device: confirm with the PIN they already have.
      if (r.hasPin) return router.replace('/auth/device-pin');
      useAuthFlow.setState({ intent: 'signUp' });
      router.replace('/auth/create-pin');
    },
    onError: () => setCode(''),
  });

  const resend = useMutation({
    mutationFn: () => api.auth.register(contact!),
    onSuccess: () => setLeft(RESEND_SECONDS),
  });

  useEffect(() => {
    if (code.length === 6 && !verify.isPending) verify.mutate(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (!contact) return null;
  const wrong = verify.error instanceof ApiRequestError && verify.error.status === 400;
  const title =
    intent === 'signIn'
      ? 'Confirm it is you'
      : intent === 'resetPin'
        ? 'Check your messages'
        : 'Enter the code';

  return (
    <AuthScaffold
      onBack={() => router.back()}
      step={intent === 'signUp' ? stepFor(space, 'code') : undefined}
      title={title}
      subtitle={`We sent a 6-digit code to ${maskContact(contact)}.`}
      footer={
        <>
          <Button
            variant="primary"
            label="Verify"
            disabled={code.length < 6}
            loading={verify.isPending}
            onPress={() => verify.mutate(code)}
          />
          <Button
            variant="outline"
            label={left > 0 ? `Resend code in 0:${String(left).padStart(2, '0')}` : 'Resend code'}
            disabled={left > 0}
            loading={resend.isPending}
            onPress={() => resend.mutate()}
          />
        </>
      }
    >
      {verify.isError && !wrong && <Banner tone="danger">{errorMessage(verify.error)}</Banner>}
      <CodeInput value={code} onChange={setCode} error={wrong} />
      {wrong && (
        <Text variant="small" color="statusDanger" accessibilityLiveRegion="assertive">
          That code is incorrect or has expired. Try again or resend.
        </Text>
      )}
      <Text variant="small" color="textMuted">
        Codes expire after 10 minutes.
      </Text>
      <Button
        variant="ghost"
        fullWidth={false}
        label={contact.phone ? 'Change phone number' : 'Change email address'}
        onPress={() => router.back()}
      />
    </AuthScaffold>
  );
}
