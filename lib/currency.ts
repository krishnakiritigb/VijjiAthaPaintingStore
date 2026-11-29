import type { Currency } from './types';

const formatters: Partial<Record<Currency, Intl.NumberFormat>> = {};

export function formatMoney(cents: number, currency: Currency): string {
  const whole = cents % 100 === 0;
  const key = `${currency}${whole ? 'w' : 'f'}` as Currency;
  formatters[key] ??= new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return formatters[key]!.format(cents / 100);
}

export function pickPrice(prices: { priceCad: number; priceUsd: number }, currency: Currency): number {
  return currency === 'USD' ? prices.priceUsd : prices.priceCad;
}
