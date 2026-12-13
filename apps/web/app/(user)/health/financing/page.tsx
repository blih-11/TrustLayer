import { LockedPage } from '../../../../lib/user/Locked';

export default function Page() {
  return (
    <LockedPage
      product="health"
      title="My financing"
      body="Apply for financing, accept offers and track repayments once your NIN and BVN are verified."
      bullets={[
        'Pay part of the bill now, spread the rest',
        'See every offer before you accept',
        'Track each repayment',
      ]}
    />
  );
}
