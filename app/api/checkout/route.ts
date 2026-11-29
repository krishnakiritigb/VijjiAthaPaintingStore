import type Stripe from 'stripe';
import { imageUrl, loadCatalogFresh } from '@/lib/catalog';
import { config } from '@/lib/config';
import { StripeNotConfigured, stripe } from '@/lib/stripe';
import type { Currency, Painting, Region, Variant } from '@/lib/types';

export const runtime = 'nodejs';

interface Problem {
  sku: string;
  message: string;
}

/**
 * Creates a Stripe Checkout Session. The browser only sends sku + quantity;
 * names, prices and stock are read from Drive here, so prices can't be tampered with.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    items?: { sku?: unknown; qty?: unknown }[];
    currency?: unknown;
    region?: unknown;
  } | null;

  if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 40) {
    return Response.json({ error: 'Your cart is empty.' }, { status: 400 });
  }

  const currency: Currency = body.currency === 'USD' ? 'USD' : 'CAD';
  const region: Region = body.region === 'US' ? 'US' : 'CA';

  const catalog = await loadCatalogFresh();
  const bySku = new Map<string, { painting: Painting; variant: Variant }>();
  for (const painting of catalog.paintings) {
    for (const variant of painting.variants) bySku.set(variant.sku, { painting, variant });
  }

  const merged = new Map<string, number>();
  for (const item of body.items) {
    const sku = typeof item.sku === 'string' ? item.sku : '';
    const qty = Number(item.qty);
    if (!sku || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      return Response.json({ error: 'Something is wrong with your cart. Refresh the page and try again.' }, { status: 400 });
    }
    merged.set(sku, (merged.get(sku) ?? 0) + qty);
  }

  const problems: Problem[] = [];
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];

  for (const [sku, qty] of merged) {
    const found = bySku.get(sku);
    if (!found) {
      problems.push({ sku, message: 'This item is no longer available.' });
      continue;
    }
    const { painting, variant } = found;
    if (variant.stock !== null && qty > variant.stock) {
      problems.push({
        sku,
        message: variant.stock === 0 ? `"${painting.name}" (${variant.medium}) has sold.` : `Only ${variant.stock} of "${painting.name}" (${variant.medium}) left.`,
      });
      continue;
    }
    lineItems.push({
      quantity: qty,
      price_data: {
        currency: currency.toLowerCase(),
        unit_amount: currency === 'USD' ? variant.priceUsd : variant.priceCad,
        ...(config.automaticTax ? { tax_behavior: 'exclusive' as const } : {}),
        product_data: {
          name: `${painting.name}: ${variant.medium}, ${variant.size}`,
          images: [`${config.siteUrl}${imageUrl(painting, 800)}`],
          metadata: { sku },
        },
      },
    });
  }

  if (problems.length) {
    return Response.json({ error: 'Some items in your cart changed.', problems }, { status: 409 });
  }

  try {
    const session = await stripe().checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      success_url: `${config.siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.siteUrl}/cart`,
      shipping_address_collection: { allowed_countries: [region] },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: region === 'CA' ? 'Tracked shipping within Canada' : 'Tracked shipping to the United States',
            fixed_amount: { amount: config.shipping[region][currency], currency: currency.toLowerCase() },
            delivery_estimate: {
              minimum: { unit: 'business_day', value: config.deliveryDays.min },
              maximum: { unit: 'business_day', value: config.deliveryDays.max },
            },
            ...(config.automaticTax ? { tax_behavior: 'exclusive' as const } : {}),
          },
        },
      ],
      ...(config.automaticTax ? { automatic_tax: { enabled: true } } : {}),
      // Holds the checkout open for 30 minutes at most.
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    });

    if (!session.url) throw new Error('Stripe did not return a checkout URL');
    return Response.json({ url: session.url });
  } catch (err) {
    if (err instanceof StripeNotConfigured) {
      return Response.json({ error: err.message }, { status: 503 });
    }
    console.error('[checkout] failed', err);
    return Response.json({ error: 'Checkout could not start. Please try again in a moment.' }, { status: 502 });
  }
}
