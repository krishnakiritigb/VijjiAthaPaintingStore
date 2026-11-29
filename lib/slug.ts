export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Stable id for one purchasable option. Does not depend on row order in the sheet. */
export function skuFor(product: string, medium: string, size: string): string {
  return [slugify(product), slugify(medium), slugify(size)].join('__');
}

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[A-Za-z0-9]{2,5}$/, '').trim();
}
