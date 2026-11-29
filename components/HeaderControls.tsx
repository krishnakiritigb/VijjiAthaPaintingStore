'use client';

import Link from 'next/link';
import type { Currency } from '@/lib/types';
import { useCart } from './CartProvider';

export function CartLink() {
  const { count, ready } = useCart();
  return (
    <Link href="/cart" className="nav-link">
      Cart{ready && count > 0 ? ` (${count})` : ''}
      <span className="sr-only">{ready && count > 0 ? `, ${count} items` : ', empty'}</span>
    </Link>
  );
}

export function CurrencyToggle() {
  const { currency, setCurrency } = useCart();
  const options: Currency[] = ['CAD', 'USD'];
  return (
    <div className="segmented" role="group" aria-label="Currency">
      {options.map((c) => (
        <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)}>
          {c}
        </button>
      ))}
    </div>
  );
}
