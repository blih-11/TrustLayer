import type { Metadata } from 'next';
import { Landing } from './Landing';

export const metadata: Metadata = {
  title: { absolute: 'TrustLayer Africa · Healthcare you can afford. Credit you can understand.' },
  description:
    'TrustLayer lets patients pay for treatment over time, and gives lenders a clear, consent-based view of a borrower’s finances. One secure identity. Two products built around you.',
};

export default function Home() {
  return <Landing />;
}
