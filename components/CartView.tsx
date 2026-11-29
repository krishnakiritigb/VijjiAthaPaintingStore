'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatMoney, pickPrice } from '@/lib/currency';
import type { ShippingTable } from '@/lib/config';
import type { Region } from '@/lib/types';
import { useCart } from './CartProvider';

interface Problem {
  sku: string;
  message: string;
}

export function CartView({ shipping, automaticTax }: { shipping: ShippingTable; automaticTax: boolean }) {
  const { items, ready, currency, setQty, remove } = useCart();
  const [region, setRegion] = useState<Region>(currency === 'USD' ? 'US' : 'CA');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [problems, setProblems] = useState<Problem[]>([]);

  if (!ready) return <p className="empty" aria-busy="true">Loading your cart.</p>;

  if (items.length === 0) {
    return (
      <p className="empty">
        Your cart is empty. <Link href="/">Browse the gallery</Link>.
      </p>
    );
  }

  const subtotal = items.reduce((sum, i) => sum + pickPrice(i, currency) * i.qty, 0);
  const shipCost = shipping[region][currency];

  async function checkout() {
    setBusy(true);
    setError('');
    setProblems([]);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items.map(({ sku, qty }) => ({ sku, qty })), currency, region }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? 'Checkout could not start. Please try again.');
      setProblems(data.problems ?? []);
    } catch {
      setError('You appear to be offline. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <div className="cart">
      <ul className="cart__list">
        {items.map((item) => (
          <li key={item.sku} className="cart__item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt="" width={96} height={96} className="cart__thumb" />
            <div className="cart__info">
              <Link href={`/painting/${item.slug}`} className="cart__name">
                {item.name}
              </Link>
              <p className="cart__label">{item.label}</p>
              <div className="qty">
                <button type="button" aria-label={`Decrease quantity of ${item.name}`} onClick={() => setQty(item.sku, item.qty - 1)}>
                  −
                </button>
                <span aria-live="polite">{item.qty}</span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${item.name}`}
                  disabled={item.stock !== null && item.qty >= item.stock}
                  onClick={() => setQty(item.sku, item.qty + 1)}
                >
                  +
                </button>
                <button type="button" className="linklike" onClick={() => remove(item.sku)}>
                  Remove
                </button>
              </div>
            </div>
            <p className="cart__line">{formatMoney(pickPrice(item, currency) * item.qty, currency)}</p>
          </li>
        ))}
      </ul>

      <section className="summary" aria-label="Order summary">
        <fieldset className="options">
          <legend>Ship to</legend>
          <div className="options__row">
            {(['CA', 'US'] as Region[]).map((r) => (
              <label key={r} className="opt">
                <input type="radio" name="region" value={r} checked={region === r} onChange={() => setRegion(r)} />
                <span>{r === 'CA' ? 'Canada' : 'United States'}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <dl className="summary__rows">
          <div>
            <dt>Subtotal</dt>
            <dd>{formatMoney(subtotal, currency)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{formatMoney(shipCost, currency)}</dd>
          </div>
          <div className="summary__total">
            <dt>Total{automaticTax ? ' before tax' : ''}</dt>
            <dd>
              {formatMoney(subtotal + shipCost, currency)} <span className="cur">{currency}</span>
            </dd>
          </div>
        </dl>
        {automaticTax ? <p className="summary__note">Sales tax is added at checkout based on your address.</p> : null}

        {error ? (
          <div className="alert" role="alert">
            <p>{error}</p>
            {problems.length ? (
              <ul>
                {problems.map((p) => (
                  <li key={p.sku}>
                    {p.message}{' '}
                    <button type="button" className="linklike" onClick={() => remove(p.sku)}>
                      Remove from cart
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <button type="button" className="btn" onClick={checkout} disabled={busy}>
          {busy ? 'Opening secure checkout' : 'Pay with Stripe'}
        </button>
        <p className="summary__note">You enter your address and card on Stripe's secure page.</p>
      </section>
    </div>
  );
}
