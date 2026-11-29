import { config } from './config';
import { skuFor, slugify, stripExtension } from './slug';
import { parseActive, parseMoneyToCents, parseStock, type SheetRow } from './sheet';
import type { Catalog, DriveImage, Painting, Variant } from './types';

/**
 * Joins the two Drive sources:
 *   - image file name (without extension)  ==  "Product" column in the sheet
 *   - every sheet row is one purchasable option (medium + size + price)
 */
export function buildCatalog(images: DriveImage[], rows: SheetRow[]): Catalog {
  const warnings: string[] = [];

  // Newest upload wins if two files share a name.
  const imageByKey = new Map<string, DriveImage>();
  [...images]
    .sort((a, b) => b.createdTime.localeCompare(a.createdTime))
    .forEach((img) => {
      const key = slugify(stripExtension(img.name));
      if (!key) return;
      if (imageByKey.has(key)) warnings.push(`Two images are named "${stripExtension(img.name)}"; using the newest.`);
      else imageByKey.set(key, img);
    });

  const byPainting = new Map<string, { image: DriveImage; rows: SheetRow[] }>();
  for (const row of rows) {
    if (!parseActive(row.values.active)) continue;
    const key = slugify(row.values.product ?? '');
    const image = imageByKey.get(key);
    if (!image) {
      warnings.push(`Sheet row ${row.rowNumber}: no image named "${row.values.product}" in the Drive folder.`);
      continue;
    }
    const entry = byPainting.get(key) ?? { image, rows: [] };
    entry.rows.push(row);
    byPainting.set(key, entry);
  }

  for (const [key, img] of imageByKey) {
    if (!byPainting.has(key)) warnings.push(`Image "${stripExtension(img.name)}" has no rows in the sheet yet (hidden from the store).`);
  }

  const paintings: Painting[] = [];
  for (const [key, { image, rows: group }] of byPainting) {
    const seen = new Set<string>();
    const variants: Variant[] = [];

    for (const row of group) {
      const v = row.values;
      let cad = parseMoneyToCents(v.priceCad);
      let usd = parseMoneyToCents(v.priceUsd);
      if (cad === null && usd === null) {
        warnings.push(`Sheet row ${row.rowNumber}: "${v.product}" has no valid price.`);
        continue;
      }
      if (cad === null) cad = Math.round((usd as number) / config.fxUsdPerCad);
      if (usd === null) usd = Math.round(cad * config.fxUsdPerCad);

      const medium = v.medium || 'Standard';
      const size = v.size || 'One size';
      const sku = skuFor(v.product!, medium, size);
      if (seen.has(sku)) {
        warnings.push(`Sheet row ${row.rowNumber}: duplicate option "${medium} / ${size}" for "${v.product}"; ignored.`);
        continue;
      }
      seen.add(sku);
      variants.push({ sku, medium, size, priceCad: cad, priceUsd: usd, stock: parseStock(v.stock) });
    }
    if (variants.length === 0) continue;

    const first = (f: 'description' | 'year' | 'series') => group.map((r) => r.values[f]).find(Boolean);
    paintings.push({
      slug: key,
      name: stripExtension(image.name),
      imageId: image.id,
      imageVersion: image.modifiedTime,
      // Drive can omit dimensions for a few minutes after upload; fall back to a 4:5 portrait.
      width: image.width || 800,
      height: image.height || 1000,
      description: first('description') ?? '',
      year: first('year'),
      series: first('series'),
      createdTime: image.createdTime,
      variants,
    });
  }

  paintings.sort((a, b) => b.createdTime.localeCompare(a.createdTime));

  return { paintings, imageIds: images.map((i) => i.id), warnings };
}
