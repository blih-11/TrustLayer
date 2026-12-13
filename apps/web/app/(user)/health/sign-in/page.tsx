import { PhoneStep } from '../../../../lib/user/PhoneStep';
import { TextLink } from '../../../../lib/user/ui';

/** WH5 Sign in */
export default function SignIn() {
  return (
    <PhoneStep
      back="/"
      title="Welcome back"
      body="Sign in to TrustLayer Healthcare with your phone number."
      next="/health/sign-in/code"
      below={
        <TextLink href="/health/start">New here? Open a request from your hospital link</TextLink>
      }
    />
  );
}
