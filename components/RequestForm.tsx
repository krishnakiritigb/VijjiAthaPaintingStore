'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

const TYPES = ['Custom painting', 'Painting from my photo', 'Print or reproduction', 'Commercial or commission', 'Something else'];
const LIMIT = 3.6 * 1024 * 1024;

/** Shrinks a photo in the browser so phone pictures fit the upload limit. Also fixes rotation. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const [max, quality] of [
    [2400, 0.86],
    [1800, 0.78],
    [1400, 0.68],
  ] as const) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // PNGs with transparency would turn black as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= LIMIT) return blob;
  }
  throw new Error('too large');
}

export function RequestForm({ contactEmail }: { contactEmail: string }) {
  const startedAt = useRef(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [imageError, setImageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onFile(file: File | undefined) {
    setImageError('');
    setImageBlob(null);
    setPreview(null);
    if (!file) return;
    try {
      const blob = await shrink(file);
      setImageBlob(blob);
      setPreview(URL.createObjectURL(blob));
    } catch {
      setImageError("This image couldn't be read. Use a JPG, PNG or WebP photo.");
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fd = new FormData(e.currentTarget);
    fd.delete('image');
    if (imageBlob) fd.append('image', imageBlob, 'reference.jpg');
    fd.set('startedAt', String(startedAt.current));
    try {
      const res = await fetch('/api/requests', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDone(true);
      else setError(data.error ?? 'Your request could not be sent. Please try again.');
    } catch {
      setError('You appear to be offline. Check your connection and try again.');
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="alert alert--ok" role="status">
        <p>
          <strong>Request sent.</strong> Thank you. You will hear back by email, usually within two business days.
        </p>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="type">What are you after?</label>
        <select id="type" name="type" required defaultValue={TYPES[0]}>
          {TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="description">Describe what you have in mind</label>
        <textarea
          id="description"
          name="description"
          rows={6}
          required
          minLength={20}
          maxLength={4000}
          placeholder="Subject, mood, colours, where it will hang, anything that matters to you."
        />
      </div>

      <div className="field">
        <label htmlFor="image">Reference image (optional)</label>
        <input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e.target.files?.[0])} />
        <p className="hint">A photo, a sketch or a painting you like. JPG, PNG or WebP. Large photos are shrunk automatically.</p>
        {imageError ? <p className="field-error" role="alert">{imageError}</p> : null}
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview of your reference image" className="form__preview" />
        ) : null}
      </div>

      <div className="form__grid">
        <div className="field">
          <label htmlFor="size">Preferred size</label>
          <input id="size" name="size" type="text" maxLength={120} placeholder="For example 24 x 36 in" />
        </div>
        <div className="field">
          <label htmlFor="budget">Budget</label>
          <input id="budget" name="budget" type="text" maxLength={80} placeholder="For example $800 CAD" />
        </div>
        <div className="field">
          <label htmlFor="neededBy">Needed by</label>
          <input id="neededBy" name="neededBy" type="text" maxLength={80} placeholder="A date or event" />
        </div>
      </div>

      <div className="form__grid">
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" name="name" type="text" required maxLength={120} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone (optional)</label>
          <input id="phone" name="phone" type="tel" maxLength={40} autoComplete="tel" />
        </div>
      </div>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {error ? (
        <div className="alert" role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      <button type="submit" className="btn btn--inline" disabled={busy}>
        {busy ? 'Sending request' : 'Send request'}
      </button>
      {contactEmail ? (
        <p className="hint">
          Prefer email? Write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      ) : null}
    </form>
  );
}
