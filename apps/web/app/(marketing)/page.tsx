import { HeroCard } from '@trustlayer/ui-web';

/** Landing page shell (Figma: App design › R03 · Landing page). Content arrives later. */
export default function Landing() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-16">
      <header className="flex items-center justify-between">
        <p className="text-xl font-bold tracking-tight">TrustLayer</p>
        <nav className="flex gap-6 text-sm font-medium text-text-secondary">
          <a href="/credit">Credit</a>
          <a href="/health">Healthcare</a>
          <a href="/hospital">For hospitals</a>
          <a href="/lender">For lenders</a>
        </nav>
      </header>
      <HeroCard className="p-10">
        <p className="text-sm text-white/80">TrustLayer Africa</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-bold tracking-tight">
          One financial identity. Credit and healthcare financing, built on it.
        </h1>
      </HeroCard>
    </main>
  );
}
