import { Suspense } from 'react';
import { OpenStore } from './OpenStore';

export const metadata = { title: { absolute: 'Opening the store · TrustLayer Africa' } };

export default function Page() {
  return (
    <Suspense>
      <OpenStore />
    </Suspense>
  );
}
