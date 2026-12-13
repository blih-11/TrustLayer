import { PhoneStep } from '../../../../../lib/user/PhoneStep';
import { StepBar, TextLink } from '../../../../../lib/user/ui';

/** WH2 Your phone number */
export default function Phone() {
  return (
    <PhoneStep
      back="/health/start"
      top={<StepBar step={1} of={3} label="Phone" />}
      title="Your phone number"
      body="We send a code to confirm it. Your hospital sees only the status of your request."
      next="/health/start/code"
      below={<TextLink href="/health/sign-in">I already have an account</TextLink>}
    />
  );
}
