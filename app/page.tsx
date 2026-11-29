import Link from 'next/link';
import { PaintingTile } from '@/components/PaintingTile';
import { getCatalog } from '@/lib/catalog';

export default async function Home({ searchParams }: { searchParams: Promise<{ medium?: string }> }) {
  const { medium } = await searchParams;
  const { paintings } = await getCatalog();

  const mediums = [...new Set(paintings.flatMap((p) => p.variants.map((v) => v.medium)))];
  const shown = medium ? paintings.filter((p) => p.variants.some((v) => v.medium === medium)) : paintings;

  return (
    <div className="page">
      <section className="intro">
        <h1>Paintings, hung one at a time.</h1>
        <p className="lede">
          Originals are one of one. Prints are made to order on canvas or photo paper. Choose a painting to see every size and finish.
        </p>
      </section>

      {mediums.length > 1 ? (
        <nav className="filters" aria-label="Filter by finish">
          <Link href="/" className="chip" aria-current={!medium ? 'page' : undefined}>
            All
          </Link>
          {mediums.map((m) => (
            <Link key={m} href={`/?medium=${encodeURIComponent(m)}`} className="chip" aria-current={medium === m ? 'page' : undefined}>
              {m}
            </Link>
          ))}
        </nav>
      ) : null}

      {shown.length === 0 ? (
        <p className="empty">
          No paintings to show yet. Add an image to the Drive folder and a matching row in the products sheet, and it appears here within a few minutes.
        </p>
      ) : (
        <div className="wall">
          {shown.map((p, i) => (
            <PaintingTile key={p.slug} painting={p} priority={i < 3} />
          ))}
        </div>
      )}
    </div>
  );
}
