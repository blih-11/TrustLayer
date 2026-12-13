import Link from 'next/link';
import { CircleCheck } from 'lucide-react';
import { buttonClass } from '@trustlayer/ui-web';
import { AuthShell, Heading } from '../../../../../lib/user/ui';

/** WO10 Password updated */
export default function Done() {
  return (
    <AuthShell product="credit">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-accent-subtle text-brand-accent">
        <CircleCheck size={26} />
      </span>
      <Heading
        title="Password updated"
        body="Sign in with your new password. Your other devices were signed out."
      />
      <Link href="/credit/sign-in" className={buttonClass('primary')}>
        Sign in
      </Link>
    </AuthShell>
  );
}
