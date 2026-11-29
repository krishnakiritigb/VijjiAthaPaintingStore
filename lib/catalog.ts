import 'server-only';
import { unstable_cache } from 'next/cache';
import { buildCatalog } from './build-catalog';
import { config } from './config';
import { listDriveImages, readProductSheet } from './google';
import { MOCK_IMAGES, mockSheet } from './mock';
import type { Catalog, Painting, Variant } from './types';

/** Reads Drive + Sheet right now (no cache). Used for checkout and webhooks. */
export async function loadCatalogFresh(): Promise<Catalog> {
  if (config.mock) return buildCatalog(MOCK_IMAGES, mockSheet().rows);

  const [images, sheet] = await Promise.all([listDriveImages(), readProductSheet()]);
  const catalog = buildCatalog(images, sheet.rows);
  if (sheet.missingRequired.length) {
    catalog.warnings.unshift(
      `The products sheet is missing a column: ${sheet.missingRequired.join(', ')}. Expected headers: Product, Medium, Size, Price CAD, Price USD, Stock, Description.`,
    );
  }
  if (catalog.warnings.length) console.warn('[catalog]\n' + catalog.warnings.join('\n'));
  return catalog;
}

/** Cached for CATALOG_CACHE_SECONDS; refresh instantly with POST /api/revalidate. */
export const getCatalog = unstable_cache(loadCatalogFresh, ['catalog-v1'], {
  revalidate: config.cacheSeconds,
  tags: ['catalog'],
});

export async function getPainting(slug: string): Promise<Painting | undefined> {
  const { paintings } = await getCatalog();
  return paintings.find((p) => p.slug === slug);
}

export function isSoldOut(v: Variant): boolean {
  return v.stock === 0;
}

export function paintingSoldOut(p: Painting): boolean {
  return p.variants.every(isSoldOut);
}

export function imageUrl(p: Pick<Painting, 'imageId' | 'imageVersion'>, width: number): string {
  return `/api/image/${encodeURIComponent(p.imageId)}?w=${width}&v=${encodeURIComponent(p.imageVersion)}`;
}
