import type Stripe from 'stripe';
import { config } from '@/lib/config';
import { decrementStock } from '@/lib/google';
import { stripe } from '@/lib/stripe';
import { revalidateTag } from 'next/cache';

export const runtime = 'nodejs';

/**
 * Stripe calls this after a successful payment. We lower the Stock column in the
 * sheet so one-of-one originals can't be sold twice.
 */
export async function POST(req: Request) {
  const signature = req.headers.get('stripe-signature');
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return new Response('Webhook is not configured', { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === 'paid' && !config.mock) {
      try {
        await applyStock(session.id);
        revalidateTag('catalog');
      } catch (err) {
        console.error('[webhook] stock update failed', err);
        // 500 makes Stripe retry later; applyStock is idempotent.
        return new Response('Stock update failed', { status: 500 });
      }
    }
  }

  return Response.json({ received: true });
}

async function applyStock(sessionId: string) {
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId, {
    expand: ['line_items.data.price.product', 'payment_intent'],
  });

  const intent = session.payment_intent && typeof session.payment_intent !== 'string' ? session.payment_intent : null;
  if (intent?.metadata?.stock_applied === '1') return; // already handled (Stripe retries)

  for (const line of session.line_items?.data ?? []) {
    const product = line.price?.product;
    const sku = product && typeof product !== 'string' && !('deleted' in product && product.deleted) ? product.metadata?.sku : undefined;
    if (!sku || !line.quantity) continue;
    const result = await decrementStock(sku, line.quantity);
    console.log(`[webhook] ${sku} x${line.quantity}: ${result}`);
  }

  if (intent) await s.paymentIntents.update(intent.id, { metadata: { stock_applied: '1' } });
}
