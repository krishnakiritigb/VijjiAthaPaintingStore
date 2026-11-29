export type Currency = 'CAD' | 'USD';
export type Region = 'CA' | 'US';

/** All money values are integer cents. */
export interface Variant {
  sku: string;
  medium: string;
  size: string;
  priceCad: number;
  priceUsd: number;
  /** null = unlimited (prints made to order). 0 = sold out. */
  stock: number | null;
}

export interface Painting {
  slug: string;
  name: string;
  imageId: string;
  /** Changes whenever the image file changes; used to bust caches. */
  imageVersion: string;
  width: number;
  height: number;
  description: string;
  year?: string;
  series?: string;
  createdTime: string;
  variants: Variant[];
}

export interface Catalog {
  paintings: Painting[];
  /** Every image id in the Drive folder (used to restrict the image proxy). */
  imageIds: string[];
  /** Human-readable problems found while reading Drive/Sheet (shown in server logs). */
  warnings: string[];
}

export interface DriveImage {
  id: string;
  name: string;
  modifiedTime: string;
  createdTime: string;
  width: number;
  height: number;
}
