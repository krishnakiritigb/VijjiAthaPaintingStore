import type { Metadata } from 'next';
import { CartView } from '@/components/CartView';
import { config } from '@/lib/config';

export const metadata: Metadata = { title: 'Cart', robots: { index: false } };

export default function CartPage() {
  return (
    <div className="page page--narrow">
      <h1 className="page-title">Your cart</h1>
      <CartView shipping={config.shipping} automaticTax={config.automaticTax} />
    </div>
  );
}
