import type { Metadata } from 'next';
import Link from 'next/link';
import { config } from '@/lib/config';

export const metadata: Metadata = { title: 'About' };

/* Edit this copy to tell your own story. */
export default function AboutPage() {
  return (
    <div className="page page--narrow prose">
      <h1 className="page-title">About {config.siteName}</h1>
      <p>
        Every painting here is made by hand. Originals are one of one: when one sells, it comes off the wall. Prints are made to order from high-resolution scans so the colour matches the original as closely as a printer allows.
      </p>
      <h2>Shipping</h2>
      <p>
        Orders ship to Canada and the United States with tracking and insurance. Originals are packed flat and framed-safe. Prints usually ship within two weeks.
      </p>
      <h2>Something specific in mind?</h2>
      <p>
        <Link href="/custom">Send a custom request</Link> with a description and a reference image.
      </p>
    </div>
  );
}
