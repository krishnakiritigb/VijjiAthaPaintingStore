import { revalidateTag } from 'next/cache';

/**
 * Refreshes the gallery immediately instead of waiting for the cache to expire.
 * POST /api/revalidate with header "x-revalidate-secret: <REVALIDATE_SECRET>".
 */
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || req.headers.get('x-revalidate-secret') !== secret) {
    return new Response('Unauthorized', { status: 401 });
  }
  revalidateTag('catalog');
  return Response.json({ revalidated: true, at: new Date().toISOString() });
}
