import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import {
  api,
  ApiRequestError,
  devicePlatform,
  errorMessage,
  useAuthFlow,
} from '@trustlayer/mobile-core';
import { Button } from '@trustlayer/ui-native';
import { completeAuth } from './finish';
import { PinEntry } from './PinEntry';
import { stepFor } from './steps';

const weak = new Set(['000000', '111111', '123456', '654321', '121212', '112233']);
const isWeak = (p: string) => weak.has(p) || /^(\d)\1+$/.test(p);
const device = { platform: devicePlatform, label: 'This phone' };

/** U7 Create PIN · HF3 New PIN */
export function CreatePinScreen() {
  const { intent, space, setNewPin } = useAuthFlow();
  return (
    <PinEntry
      onBack={() => router.back()}
      step={intent === 'signUp' ? stepFor(space, 'pin') : undefined}
      title={intent === 'resetPin' ? 'Create a new PIN' : 'Create a 6-digit PIN'}
      subtitle="You will use it to unlock the app on this device."
      note="Avoid obvious PINs such as 123456. PIN rules are set by security."
      onComplete={(pin) => {
        if (isWeak(pin)) return 'That PIN is too easy to guess. Try another.';
        setNewPin(pin);
        router.push('/auth/confirm-pin');
      }}
    />
  );
}

/** U8 Confirm PIN · U8-a PIN mismatch */
export function ConfirmPinScreen() {
  const { intent, space, newPin, setupToken, contact } = useAuthFlow();
  const save = useMutation({
    mutationFn: (pin: string) =>
      intent === 'resetPin'
        ? api.auth.resetPin({ setupToken: setupToken!, pin, device })
        : api.auth.setPin({ setupToken: setupToken!, pin, device }),
    onSuccess: (tokens) => completeAuth(tokens, contact!),
  });
  return (
    <PinEntry
      onBack={() => router.back()}
      step={intent === 'signUp' ? stepFor(space, 'pin') : undefined}
      title="Confirm your PIN"
      subtitle="Enter the same PIN again."
      busy={save.isPending}
      onComplete={async (pin) => {
        if (pin !== newPin) return 'PINs do not match. Try again.';
        try {
          await save.mutateAsync(pin);
        } catch (e) {
          if (e instanceof ApiRequestError && e.status === 401) {
            router.replace('/auth/contact');
            return;
          }
          return errorMessage(e);
        }
      }}
    />
  );
}

/** SI7 New device: an existing account confirms with its current PIN. */
export function DevicePinScreen() {
  const { setupToken, contact, space } = useAuthFlow();
  const trust = useMutation({
    mutationFn: (pin: string) => api.auth.trustDevice({ setupToken: setupToken!, pin, device }),
    onSuccess: (tokens) => {
      useAuthFlow.setState({ intent: 'signIn' });
      return completeAuth(tokens, contact!);
    },
  });
  return (
    <PinEntry
      onBack={() => router.back()}
      title="Enter your PIN"
      subtitle="This is a new device. Enter the PIN you already use with Trustlayer."
      busy={trust.isPending}
      onComplete={async (pin) => {
        try {
          await trust.mutateAsync(pin);
        } catch (e) {
          if (e instanceof ApiRequestError && e.status === 401) return 'Incorrect PIN. Try again.';
          return errorMessage(e);
        }
      }}
      below={
        <Button
          variant="ghost"
          label="Forgot PIN?"
          onPress={() => {
            useAuthFlow.getState().start('resetPin', space);
            router.replace('/auth/contact');
          }}
        />
      }
    />
  );
}
