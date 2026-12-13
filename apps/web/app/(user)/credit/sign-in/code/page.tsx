'use client';
import { useRouter } from 'next/navigation';
import { api } from '../../../../../lib/user/api';
import { startSession } from '../../../../../lib/user/auth';
import { CodeStep } from '../../../../../lib/user/CodeStep';
import { TextLink } from '../../../../../lib/user/ui';

/** WO1-b Sign in with a code */
export default function CreditSignInCode() {
  const router = useRouter();
  return (
    <CodeStep
      product="credit"
      back="/credit/sign-in"
      title="Enter your code"
      body={(f) => `We sent a 6-digit code to ${f.masked ?? 'you'}. It expires in 10 minutes.`}
      action="Verify and sign in"
      onVerify={async (code, f) => {
        const r = await api.auth.verify({
          ...(f.email ? { email: f.email } : { phone: f.phone! }),
          code,
        });
        await startSession(r.setupToken);
        router.replace('/credit');
      }}
      below={<TextLink href="/credit/sign-in">Use my password instead</TextLink>}
    />
  );
}
