import type { MetadataRoute } from 'next';
import { getCatalog } from '@/lib/catalog';
import { config } from '@/lib/config';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { paintings } = await getCatalog();
  const base = config.siteUrl;
  return [
    { url: base, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/custom` },
    { url: `${base}/about` },
    ...paintings.map((p) => ({ url: `${base}/painting/${p.slug}`, lastModified: p.imageVersion || undefined })),
  ];
}
