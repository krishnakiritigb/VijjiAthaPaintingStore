import type { Currency, Region } from './types';

function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

const hasGoogle = Boolean(
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON &&
    process.env.GOOGLE_DRIVE_IMAGES_FOLDER_ID &&
    process.env.GOOGLE_SHEET_ID,
);

function cents(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export const config = {
  siteName: process.env.NEXT_PUBLIC_SITE_NAME || 'Studio Paintings',
  siteUrl: siteUrl(),
  contactEmail: process.env.CONTACT_EMAIL || '',
  /** Demo data is used until Google Drive + Sheet are fully configured. */
  mock: process.env.USE_MOCK_DATA === 'true' || !hasGoogle,
  cacheSeconds: Math.max(10, Number.parseInt(process.env.CATALOG_CACHE_SECONDS ?? '300', 10) || 300),
  fxUsdPerCad: Number.parseFloat(process.env.FX_USD_PER_CAD ?? '') || 0.72,
  automaticTax: process.env.STRIPE_AUTOMATIC_TAX === 'true',
  /** Flat per-order shipping, in cents, by destination and checkout currency. */
  shipping: {
    CA: { CAD: cents('SHIPPING_CA_CAD', 2500), USD: cents('SHIPPING_CA_USD', 1800) },
    US: { CAD: cents('SHIPPING_US_CAD', 4500), USD: cents('SHIPPING_US_USD', 3200) },
  } satisfies Record<Region, Record<Currency, number>>,
  deliveryDays: { min: 5, max: 12 },
};

export type ShippingTable = typeof config.shipping;
