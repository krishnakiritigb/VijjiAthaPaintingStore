import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { getCatalog } from '@/lib/catalog';
import { config } from '@/lib/config';
import { downloadDriveImage } from '@/lib/google';

export const runtime = 'nodejs';
export const maxDuration = 30;

const WIDTHS = [400, 800, 1200, 1600, 2400];

function nearestWidth(requested: number): number {
  if (!Number.isFinite(requested)) return 800;
  return WIDTHS.find((w) => w >= requested) ?? WIDTHS[WIDTHS.length - 1];
}

/**
 * Streams a painting from the private Drive folder, resized and converted to WebP.
 * Only ids that are in the images folder are served, so this can't be used to
 * read other files the service account can see (such as the products sheet).
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const width = nearestWidth(Number.parseInt(new URL(req.url).searchParams.get('w') ?? '800', 10));

  const catalog = await getCatalog();
  if (!catalog.imageIds.includes(id)) return new Response('Not found', { status: 404 });

  try {
    let input: Buffer;
    if (config.mock) {
      const file = id.replace(/^mock-/, '').replace(/[^a-z0-9-]/g, '');
      input = await readFile(path.join(process.cwd(), 'public', 'mock', `${file}.svg`));
    } else {
      input = await downloadDriveImage(id);
    }

    const out = await sharp(input, { density: 144 })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    return new Response(new Uint8Array(out), {
      headers: {
        'Content-Type': 'image/webp',
        // The URL carries ?v=<modifiedTime>, so a replaced file gets a new URL.
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('[image] failed', id, err);
    return new Response('Image unavailable', { status: 502 });
  }
}
