'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCart } from './CartProvider';
import { Price } from './Price';
import type { Variant } from '@/lib/types';

interface Props {
  slug: string;
  name: string;
  thumb: string;
  variants: Variant[];
}

export function AddToCart({ slug, name, thumb, variants }: Props) {
  const { add, items } = useCart();

  const mediums = useMemo(() => [...new Set(variants.map((v) => v.medium))], [variants]);
  const firstAvailable = variants.find((v) => v.stock !== 0) ?? variants[0];

  const [medium, setMedium] = useState(firstAvailable.medium);
  const [sku, setSku] = useState(firstAvailable.sku);
  const [justAdded, setJustAdded] = useState(false);

  const sizes = variants.filter((v) => v.medium === medium);
  const selected = variants.find((v) => v.sku === sku) ?? sizes[0];

  const inCart = items.find((i) => i.sku === selected.sku)?.qty ?? 0;
  const soldOut = selected.stock === 0;
  const atLimit = selected.stock !== null && inCart >= selected.stock;

  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 2500);
    return () => clearTimeout(t);
  }, [justAdded]);

  function chooseMedium(next: string) {
    setMedium(next);
    const options = variants.filter((v) => v.medium === next);
    setSku((options.find((v) => v.stock !== 0) ?? options[0]).sku);
  }

  function addToCart() {
    add({
      sku: selected.sku,
      name,
      slug,
      label: `${selected.medium}, ${selected.size}`,
      image: thumb,
      priceCad: selected.priceCad,
      priceUsd: selected.priceUsd,
      stock: selected.stock,
    });
    setJustAdded(true);
  }

  return (
    <div className="buy">
      {mediums.length > 1 ? (
        <fieldset className="options">
          <legend>Finish</legend>
          <div className="options__row">
            {mediums.map((m) => (
              <label key={m} className="opt">
                <input type="radio" name="medium" value={m} checked={medium === m} onChange={() => chooseMedium(m)} />
                <span>{m}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset className="options">
        <legend>Size</legend>
        <div className="options__row">
          {sizes.map((v) => (
            <label key={v.sku} className="opt">
              <input type="radio" name="size" value={v.sku} checked={sku === v.sku} disabled={v.stock === 0} onChange={() => setSku(v.sku)} />
              <span>
                {v.size}
                {v.stock === 0 ? ' (sold)' : ''}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="buy__price">
        <Price cad={selected.priceCad} usd={selected.priceUsd} />
      </p>
      <p className="buy__stock">
        {soldOut
          ? 'This one has sold.'
          : selected.stock === 1
            ? 'Original. Only one exists.'
            : selected.stock !== null
              ? `${selected.stock} available`
              : 'Made to order. Ships in about two weeks.'}
      </p>

      <button type="button" className="btn" onClick={addToCart} disabled={soldOut || atLimit}>
        {soldOut ? 'Sold' : atLimit ? 'In your cart' : 'Add to cart'}
      </button>
      <p className="buy__status" role="status" aria-live="polite">
        {justAdded ? (
          <>
            Added. <Link href="/cart">View cart</Link>
          </>
        ) : (
          ''
        )}
      </p>
    </div>
  );
}
