'use client';

import { formatMoney, pickPrice } from '@/lib/currency';
import { useCart } from './CartProvider';

export function Price({ cad, usd, prefix }: { cad: number; usd: number; prefix?: string }) {
  const { currency } = useCart();
  return (
    <span className="price">
      {prefix ? `${prefix} ` : ''}
      {formatMoney(pickPrice({ priceCad: cad, priceUsd: usd }, currency), currency)}
    </span>
  );
}
