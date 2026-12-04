import { HeroCard, SpaceSwitchCard } from '@trustlayer/ui-web';

export const metadata = { title: 'Healthcare' };

export default function HealthHome() {
  return (
    <>
      <div>
        <p className="text-sm text-text-secondary">Good morning</p>
        <h1 className="text-xl font-semibold">Welcome to TrustLayer</h1>
      </div>
      <HeroCard>
        <p className="text-[11px] font-medium uppercase tracking-wide text-white/80">Start here</p>
        <p className="mt-1.5 text-2xl font-semibold">Start a financing request</p>
        <p className="mt-1.5 text-xs text-white/85">
          Find a participating hospital and enter your bill reference.
        </p>
      </HeroCard>
      <SpaceSwitchCard to="credit" href="/credit" />
    </>
  );
}
