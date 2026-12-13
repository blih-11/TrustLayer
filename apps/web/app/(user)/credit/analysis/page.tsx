import { LockedPage } from '../../../../lib/user/Locked';

export default function Page() {
  return (
    <LockedPage
      product="credit"
      title="Analysis"
      body="An AI analysis reads your accounts and documents and explains your money. It needs your NIN and BVN first, so it can only ever describe you."
      bullets={[
        'Income, spending and stability, with the evidence',
        'Unusual activity flagged for you to check',
        'A report you choose to share',
      ]}
    />
  );
}
