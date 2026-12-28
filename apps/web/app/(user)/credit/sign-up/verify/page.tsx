'use client';
import { useRouter } from 'next/navigation';
import { api, flow } from '../../../../../lib/user/api';
import { signUp, startSession } from '../../../../../lib/user/auth';
import { CodeStep } from '../../../../../lib/user/CodeStep';
import { StepBar, TextLink } from '../../../../../lib/user/ui';

/** WO3 Create profile: verify */
export default function CreditSignUpVerify() {
  const router = useRouter();
  return (
    <CodeStep
      product="credit"
      back="/credit/sign-up"
      top={<StepBar step={2} of={5} label="Verify" />}
      title="Verify your phone"
      body={(f) => `Enter the 6-digit code we sent to ${f.phone ?? 'your phone'}.`}
      resend={() =>
        api.auth.register({ phone: flow.get().phone!, password: signUp.password || undefined })
      }
      onVerify={async (code, f) => {
        const r = await api.auth.verify({ phone: f.phone!, code });
        await startSession(r.setupToken);
        const [first, ...rest] = (f.fullName ?? '').split(/\s+/);
        await api.me.updateProfile({
          firstName: first || 'Customer',
          lastName: rest.join(' ') || '-',
          ...(f.email ? { email: f.email } : {}),
        });
        await api.me.enroll('credit');
        router.replace('/credit/sign-up/permissions');
      }}
      below={<TextLink href="/credit/sign-up">Change my phone number</TextLink>}
    />
  );
}
