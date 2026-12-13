'use client';
import { useRouter } from 'next/navigation';
import { CodeStep } from '../../../../../lib/user/CodeStep';
import { healthSignedIn } from '../../../../../lib/user/health';
import { StepBar } from '../../../../../lib/user/ui';

/** WH3 Enter the code */
export default function Code() {
  const router = useRouter();
  return (
    <CodeStep
      product="health"
      back="/health/start/phone"
      top={<StepBar step={2} of={3} label="Code" />}
      title="Enter the code"
      body={(f) => `We sent a 6-digit code to ${f.masked ?? 'your phone'}.`}
      onVerify={async (code) => router.replace(await healthSignedIn(code))}
    />
  );
}
