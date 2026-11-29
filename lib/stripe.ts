import 'server-only';
import Stripe from 'stripe';

export class StripeNotConfigured extends Error {
  constructor() {
    super('Payments are not set up yet. Add STRIPE_SECRET_KEY to the environment.');
  }
}

let client: Stripe | undefined;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeNotConfigured();
  client ??= new Stripe(key);
  return client;
}
