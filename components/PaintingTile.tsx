import Link from 'next/link';
import { imageUrl, paintingSoldOut } from '@/lib/catalog';
import type { Painting } from '@/lib/types';
import { Price } from './Price';

export function PaintingTile({ painting, priority = false }: { painting: Painting; priority?: boolean }) {
  const available = painting.variants.filter((v) => v.stock !== 0);
  const cheapest = available.length
    ? available.reduce((a, b) => (a.priceCad <= b.priceCad ? a : b))
    : null;
  const mediums = [...new Set(painting.variants.map((v) => v.medium))];
  const soldOut = paintingSoldOut(painting);

  return (
    <article className="tile">
      <Link href={`/painting/${painting.slug}`} className="tile__link" aria-label={painting.name}>
        <div className="frame" style={{ aspectRatio: `${painting.width} / ${painting.height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl(painting, 800)}
            srcSet={[400, 800, 1200].map((w) => `${imageUrl(painting, w)} ${w}w`).join(', ')}
            sizes="(min-width: 1500px) 24vw, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 96vw"
            width={painting.width}
            height={painting.height}
            alt={`${painting.name}${painting.description ? `. ${painting.description}` : ''}`}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
          />
        </div>
        <div className="caption">
          <h2 className="caption__title">{painting.name}</h2>
          <p className="caption__meta">
            {mediums.join(', ')}
            {painting.year ? `, ${painting.year}` : ''}
          </p>
          <p className="caption__price">
            {cheapest ? <Price cad={cheapest.priceCad} usd={cheapest.priceUsd} prefix={available.length > 1 ? 'From' : ''} /> : null}
            {soldOut ? <span className="sold">Sold</span> : null}
          </p>
        </div>
      </Link>
    </article>
  );
}
