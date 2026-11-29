import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCart } from '@/components/AddToCart';
import { getPainting, imageUrl } from '@/lib/catalog';
import { config } from '@/lib/config';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const painting = await getPainting((await params).slug);
  if (!painting) return {};
  const description = painting.description || `${painting.name}, available as ${[...new Set(painting.variants.map((v) => v.medium))].join(', ')}.`;
  return {
    title: painting.name,
    description,
    openGraph: { title: painting.name, description, images: [{ url: imageUrl(painting, 1200), width: 1200 }] },
  };
}

export default async function PaintingPage({ params }: Params) {
  const painting = await getPainting((await params).slug);
  if (!painting) notFound();

  const prices = painting.variants.map((v) => v.priceCad);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: painting.name,
    description: painting.description || undefined,
    image: `${config.siteUrl}${imageUrl(painting, 1200)}`,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'CAD',
      lowPrice: (Math.min(...prices) / 100).toFixed(2),
      highPrice: (Math.max(...prices) / 100).toFixed(2),
      offerCount: painting.variants.length,
      availability: painting.variants.some((v) => v.stock !== 0) ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    },
  };

  return (
    <div className="page product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <div className="product__art">
        <p className="crumb">
          <Link href="/">Gallery</Link>
        </p>
        <div className="frame frame--large" style={{ aspectRatio: `${painting.width} / ${painting.height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl(painting, 1600)}
            srcSet={[800, 1200, 1600, 2400].map((w) => `${imageUrl(painting, w)} ${w}w`).join(', ')}
            sizes="(min-width: 900px) 60vw, 96vw"
            width={painting.width}
            height={painting.height}
            alt={painting.name}
            fetchPriority="high"
          />
        </div>
      </div>

      <aside className="wall-label" aria-label="Details and purchase options">
        <h1>{painting.name}</h1>
        <p className="wall-label__sub">{[painting.series, painting.year].filter(Boolean).join(', ')}</p>
        {painting.description ? <p className="wall-label__text">{painting.description}</p> : null}
        <AddToCart slug={painting.slug} name={painting.name} thumb={imageUrl(painting, 400)} variants={painting.variants} />
        <p className="wall-label__note">
          Want a different size or finish? <Link href="/custom">Send a custom request</Link>.
        </p>
      </aside>
    </div>
  );
}
