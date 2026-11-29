/**
 * Parsing for the products spreadsheet. Column headers are matched loosely
 * (case, spaces and punctuation are ignored) so "Price (CAD)", "price cad" and
 * "PriceCAD" all work.
 */

export type Field =
  | 'product'
  | 'description'
  | 'medium'
  | 'size'
  | 'priceCad'
  | 'priceUsd'
  | 'stock'
  | 'active'
  | 'year'
  | 'series';

const ALIASES: Record<Field, string[]> = {
  product: ['product', 'productname', 'name', 'painting', 'title', 'image', 'imagename'],
  description: ['description', 'about', 'details', 'story', 'notes'],
  medium: ['medium', 'type', 'format', 'configuration', 'material', 'option'],
  size: ['size', 'dimensions', 'dimension'],
  priceCad: ['pricecad', 'cad', 'price', 'pricecanadian'],
  priceUsd: ['priceusd', 'usd', 'priceus'],
  stock: ['stock', 'quantity', 'qty', 'inventory', 'available'],
  active: ['active', 'published', 'visible', 'live', 'show'],
  year: ['year'],
  series: ['series', 'collection'],
};

export interface SheetRow {
  /** 1-based row number in the sheet (header is row 1). */
  rowNumber: number;
  values: Partial<Record<Field, string>>;
}

export interface ParsedSheet {
  rows: SheetRow[];
  /** 0-based index of the stock column, or null if the sheet has none. */
  stockColumn: number | null;
  missingRequired: Field[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseSheet(values: string[][]): ParsedSheet {
  const [header = [], ...body] = values;
  const columnFor = new Map<Field, number>();

  header.forEach((cell, index) => {
    const key = norm(String(cell ?? ''));
    if (!key) return;
    (Object.keys(ALIASES) as Field[]).forEach((field) => {
      // First matching column wins; earlier aliases are more specific.
      if (!columnFor.has(field) && ALIASES[field].includes(key)) columnFor.set(field, index);
    });
  });

  // "Price" alone should only count for CAD if there is no explicit CAD column.
  const rows: SheetRow[] = [];
  body.forEach((cells, i) => {
    const row: Partial<Record<Field, string>> = {};
    columnFor.forEach((col, field) => {
      const v = String(cells[col] ?? '').trim();
      if (v !== '') row[field] = v;
    });
    if (row.product) rows.push({ rowNumber: i + 2, values: row });
  });

  const missingRequired: Field[] = [];
  if (!columnFor.has('product')) missingRequired.push('product');
  if (!columnFor.has('priceCad') && !columnFor.has('priceUsd')) missingRequired.push('priceCad');

  return { rows, stockColumn: columnFor.get('stock') ?? null, missingRequired };
}

export function parseMoneyToCents(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseFloat(raw.replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function parseActive(raw: string | undefined): boolean {
  if (raw === undefined) return true;
  return !/^(false|no|n|0|hidden|off|inactive|draft)$/i.test(raw.trim());
}

/** Blank or non-numeric = unlimited. "sold" / "sold out" / 0 = none left. */
export function parseStock(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  if (/^sold/i.test(raw.trim())) return 0;
  const n = Number.parseInt(raw.replace(/[^0-9\-]/g, ''), 10);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, n);
}

export function columnLetter(index: number): string {
  let n = index;
  let s = '';
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}
