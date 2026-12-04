import { HeroCard, SpaceSwitchCard } from '@trustlayer/ui-web';

export const metadata = { title: 'Credit' };

export default function CreditHome() {
  return (
    <>
      <div>
        <p className="text-sm text-text-secondary">Good morning</p>
        <h1 className="text-xl font-semibold">Welcome to TrustLayer</h1>
      </div>
      <HeroCard>
        <p className="text-xs text-white/80">Net this month</p>
        <p className="mt-2 text-4xl font-bold">₦0</p>
        <p className="mt-2 text-xs text-white/80">
          Connect an account to see where your money comes in.
        </p>
      </HeroCard>
      <SpaceSwitchCard to="health" href="/health" />
    </>
  );
}
