import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import '@fontsource-variable/bodoni-moda';
import '@fontsource-variable/instrument-sans';
import './globals.css';
import { CartProvider } from '@/components/CartProvider';
import { Footer, Header } from '@/components/Header';
import { config } from '@/lib/config';
import type { Currency } from '@/lib/types';
import { SpeedInsights } from '@vercel/speed-insights/next';

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: { default: `${config.siteName}: original paintings and prints`, template: `%s | ${config.siteName}` },
  description: 'Original paintings, canvas prints and photo prints. Shipping available in the Greater Toronto Area (GTA).',
  openGraph: { type: 'website', siteName: config.siteName },
};

export const viewport: Viewport = { themeColor: '#E3E5E2' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get('currency')?.value;
  const country = (await headers()).get('x-vercel-ip-country');
  const initialCurrency: Currency = saved === 'USD' || saved === 'CAD' ? saved : country === 'US' ? 'USD' : 'CAD';

  return (
    <html lang="en-CA">
      <body>
        <CartProvider initialCurrency={initialCurrency}>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </CartProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
