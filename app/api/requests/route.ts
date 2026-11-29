import sharp from 'sharp';
import { config } from '@/lib/config';
import { appendRequestRow, uploadRequestImage } from '@/lib/google';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // hosting limit for request bodies is ~4.5 MB
const REQUEST_TYPES = ['Custom painting', 'Painting from my photo', 'Print or reproduction', 'Commercial or commission', 'Something else'];

// Best-effort limiter (per server instance): 5 requests per IP per hour.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? '').trim().slice(0, max);

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return fail('Too many requests from this connection. Please try again later.', 429);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return fail('The form could not be read. If you attached a large image, try a smaller one.', 413);
  }

  // Bots fill the hidden field or submit instantly; pretend success so they move on.
  const startedAt = Number(fd.get('startedAt'));
  if (text(fd, 'website', 100) || (Number.isFinite(startedAt) && Date.now() - startedAt < 2500)) {
    return Response.json({ ok: true });
  }

  const name = text(fd, 'name', 120);
  const email = text(fd, 'email', 200);
  const phone = text(fd, 'phone', 40);
  const type = text(fd, 'type', 60);
  const size = text(fd, 'size', 120);
  const budget = text(fd, 'budget', 80);
  const neededBy = text(fd, 'neededBy', 80);
  const description = text(fd, 'description', 4000);

  if (!name) return fail('Enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email address so we can reply.');
  if (!REQUEST_TYPES.includes(type)) return fail('Choose what kind of request this is.');
  if (description.length < 20) return fail('Describe what you have in mind in a couple of sentences.');

  // Reference image: verify it really is an image, strip location/camera data, shrink.
  let image: Buffer | null = null;
  const file = fd.get('image');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) return fail('That image is over 4 MB. Choose a smaller one.', 413);
    try {
      const input = Buffer.from(await file.arrayBuffer());
      const meta = await sharp(input).metadata();
      if (!meta.format || !['jpeg', 'png', 'webp', 'heif', 'gif'].includes(meta.format)) throw new Error('unsupported');
      image = await sharp(input).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
    } catch {
      return fail('That file could not be read as an image. Use a JPG, PNG or WebP.');
    }
  }

  const received = new Date().toISOString();

  if (config.mock) {
    console.log('[requests] demo mode, not saved:', { name, email, type, size, description, image: image?.length ?? 0 });
    return Response.json({ ok: true, demo: true });
  }

  let imageLink = '';
  let imageNote = '';
  if (image) {
    try {
      const safeName = name.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 30) || 'request';
      imageLink = (await uploadRequestImage(`${received.slice(0, 10)}-${safeName}.jpg`, image)) ?? '';
      if (!imageLink) imageNote = 'Image attached to email only (no requests folder configured)';
    } catch (err) {
      console.error('[requests] drive upload failed', err);
      imageNote = 'Image upload failed (check the requests folder is in a Shared Drive)';
    }
  }

  try {
    await appendRequestRow([received, name, email, phone, type, size, budget, neededBy, description, imageLink || imageNote, 'New']);
  } catch (err) {
    console.error('[requests] sheet append failed', err);
    return fail(
      `Your request could not be saved.${config.contactEmail ? ` Please email ${config.contactEmail} instead.` : ' Please try again shortly.'}`,
      502,
    );
  }

  await notifyByEmail({ received, name, email, phone, type, size, budget, neededBy, description, imageLink }, image);

  return Response.json({ ok: true });
}

/** Optional: email the studio with the image attached, via Resend (set RESEND_API_KEY and NOTIFY_EMAIL). */
async function notifyByEmail(r: Record<string, string>, image: Buffer | null) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.REQUESTS_FROM_EMAIL || 'Custom requests <onboarding@resend.dev>',
        to: [to],
        reply_to: r.email,
        subject: `New custom request: ${r.type} from ${r.name}`,
        html: `<p><b>${esc(r.name)}</b> (${esc(r.email)}${r.phone ? ', ' + esc(r.phone) : ''})</p>
<p>${esc(r.type)}${r.size ? ' · ' + esc(r.size) : ''}${r.budget ? ' · budget ' + esc(r.budget) : ''}${r.neededBy ? ' · needed by ' + esc(r.neededBy) : ''}</p>
<p style="white-space:pre-wrap">${esc(r.description)}</p>${r.imageLink ? `<p><a href="${esc(r.imageLink)}">Reference image in Drive</a></p>` : ''}`,
        attachments: image ? [{ filename: 'reference.jpg', content: image.toString('base64') }] : undefined,
      }),
    });
    if (!res.ok) console.error('[requests] email failed', res.status, await res.text());
  } catch (err) {
    console.error('[requests] email failed', err);
  }
}
