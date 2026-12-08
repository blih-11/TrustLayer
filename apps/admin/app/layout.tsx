import type { Metadata } from 'next';
import { AdminRoot } from '../lib/Root';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'TrustLayer Admin', template: '%s · TrustLayer Admin' },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full font-sans">
        <AdminRoot>{children}</AdminRoot>
      </body>
    </html>
  );
}
