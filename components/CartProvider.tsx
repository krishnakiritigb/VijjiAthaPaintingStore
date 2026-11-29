'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Currency } from '@/lib/types';

export interface CartItem {
  sku: string;
  qty: number;
  /** Display snapshot taken when the item was added. The server re-prices at checkout. */
  name: string;
  slug: string;
  label: string;
  image: string;
  priceCad: number;
  priceUsd: number;
  /** null = unlimited */
  stock: number | null;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  ready: boolean;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  add: (item: Omit<CartItem, 'qty'>, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = 'cart-v1';

function clampQty(qty: number, stock: number | null): number {
  const max = stock === null ? 10 : Math.min(10, stock);
  return Math.max(0, Math.min(qty, max));
}

export function CartProvider({ initialCurrency, children }: { initialCurrency: Currency; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [currency, setCurrencyState] = useState<Currency>(initialCurrency);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      if (Array.isArray(saved)) setItems(saved.filter((i) => i && typeof i.sku === 'string' && Number.isInteger(i.qty)));
    } catch {
      /* private mode or corrupt data: start with an empty cart */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable; the cart still works for this visit */
    }
  }, [items, ready]);

  const setCurrency = useCallback((c: Currency) => {
    setCurrencyState(c);
    document.cookie = `currency=${c}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const add = useCallback((item: Omit<CartItem, 'qty'>, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.sku === item.sku);
      if (existing) {
        return prev.map((i) => (i.sku === item.sku ? { ...i, ...item, qty: clampQty(i.qty + qty, item.stock) } : i));
      }
      const q = clampQty(qty, item.stock);
      return q > 0 ? [...prev, { ...item, qty: q }] : prev;
    });
  }, []);

  const setQty = useCallback((sku: string, qty: number) => {
    setItems((prev) =>
      prev.flatMap((i) => {
        if (i.sku !== sku) return [i];
        const q = clampQty(qty, i.stock);
        return q > 0 ? [{ ...i, qty: q }] : [];
      }),
    );
  }, []);

  const remove = useCallback((sku: string) => setItems((prev) => prev.filter((i) => i.sku !== sku)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      ready,
      currency,
      setCurrency,
      add,
      setQty,
      remove,
      clear,
    }),
    [items, ready, currency, setCurrency, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
