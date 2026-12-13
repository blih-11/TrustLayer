import { LockedPage } from '../../../../lib/user/Locked';

export default function Page() {
  return (
    <LockedPage
      product="credit"
      title="Financial identity"
      body="Your financial identity is the verified profile lenders see when you share it. Verify your NIN and BVN to build it."
      bullets={[
        'One profile, built from your own data',
        'You choose who sees it and for how long',
        'Every claim shows its evidence',
      ]}
    />
  );
}
