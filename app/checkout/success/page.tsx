import type { Metadata } from 'next';
import Link from 'next/link';
import { ClearCart } from '@/components/ClearCart';
import { formatMoney } from '@/lib/currency';
import { stripe } from '@/lib/stripe';
import type { Currency } from '@/lib/types';

export const metadata: Metadata = { title: 'Thank you', robots: { index: false } };

export default async function Success({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;

  let email: string | null = null;
  let total: string | null = null;
  let paid = false;

  if (session_id && /^cs_[A-Za-z0-9_]+$/.test(session_id)) {
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      paid = session.payment_status === 'paid';
      email = session.customer_details?.email ?? null;
      if (session.amount_total != null && session.currency) {
        total = formatMoney(session.amount_total, session.currency.toUpperCase() as Currency);
      }
    } catch {
      /* Stripe unreachable or not configured: show the generic confirmation below */
    }
  }

  return (
    <div className="page page--narrow">
      {paid ? <ClearCart /> : null}
      <h1 className="page-title">{paid ? 'Thank you. Your order is in.' : 'Checkout finished'}</h1>
      <p className="lede">
        {paid
          ? `${email ? `A receipt is on its way to ${email}.` : 'A receipt is on its way to your email.'} ${total ? `You paid ${total}.` : ''} We will email you again when your painting ships.`
          : 'If you completed payment, a receipt from Stripe will arrive by email shortly. If you did not, your cart is still saved.'}
      </p>
      <p>
        <Link href="/" className="btn btn--inline">
          Back to the gallery
        </Link>
      </p>
    </div>
  );
}
