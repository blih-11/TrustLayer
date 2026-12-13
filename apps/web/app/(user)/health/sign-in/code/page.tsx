'use client';
import { useRouter } from 'next/navigation';
import { CodeStep } from '../../../../../lib/user/CodeStep';
import { healthSignedIn } from '../../../../../lib/user/health';

/** WH5 Sign in: code */
export default function Code() {
  const router = useRouter();
  return (
    <CodeStep
      product="health"
      back="/health/sign-in"
      title="Enter your code"
      body={(f) => `We sent a 6-digit code to ${f.masked ?? 'your phone'}.`}
      action="Verify and sign in"
      onVerify={async (code) => router.replace(await healthSignedIn(code))}
    />
  );
}
