'use client';
import { useRouter } from 'next/navigation';
import { api, flow } from '../../../../../lib/user/api';
import { CodeStep } from '../../../../../lib/user/CodeStep';

/** WO8 Reset: enter code */
export default function ForgotCode() {
  const router = useRouter();
  return (
    <CodeStep
      product="credit"
      back="/credit/forgot"
      title="Check your messages"
      body={(f) => `If ${f.masked ?? 'that'} matches a profile, we sent a 6-digit code to it.`}
      resend={() => {
        const f = flow.get();
        return api.auth.forgotPassword(f.email ? { email: f.email } : { phone: f.phone! });
      }}
      onVerify={async (code, f) => {
        const r = await api.auth.verify({
          ...(f.email ? { email: f.email } : { phone: f.phone! }),
          code,
        });
        flow.set({ ...f, setupToken: r.setupToken });
        router.replace('/credit/forgot/new');
      }}
    />
  );
}
