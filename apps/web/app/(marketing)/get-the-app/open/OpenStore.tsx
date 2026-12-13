'use client';
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { storeLinks, toAppId } from '../apps';

/** Where the QR code points: sends a phone straight to its own app store. */
export function OpenStore() {
  const params = useSearchParams();
  const app = toAppId(params.get('app'));
  const links = storeLinks(app);
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/android/i.test(ua)) window.location.replace(links.android);
    else if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document))
      window.location.replace(links.ios);
    else window.location.replace(`/get-the-app?app=${app}`);
  }, [app, links.android, links.ios]);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#060c1a] px-6 text-center text-white">
      <p className="text-lg font-semibold">Opening the store…</p>
      <p className="text-sm text-[#96a9c6]">
        <a className="underline" href={links.android}>
          Google Play
        </a>{' '}
        ·{' '}
        <a className="underline" href={links.ios}>
          App Store
        </a>
      </p>
    </main>
  );
}
