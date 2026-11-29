import type { Metadata } from 'next';
import Link from 'next/link';
import { config } from '@/lib/config';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <div className="page page--narrow prose">
      <h1 className="page-title">About Me</h1>
      <p>Namaskaram 🙏🏼</p>
      <p>
        My art is the reflection of my soul, my journey of self-expression and my creativity. Each of my pieces is a one-of-a-kind masterpiece, crafted with love and care. Every piece is carefully handcrafted with precision and passion.
      </p>

      <h2>Commission Work</h2>
      <p>
        Commission a custom art piece that reflects your personality or brand. Experience bespoke art tailored to your unique needs and style. Get a personalized art piece that tells your story.
      </p>
      <p>
        <Link href="/custom">Let's collaborate</Link> on a custom art project that brings your vision to life. Give the gift of unique, handmade art – commission a piece today! Partner with me to create art that exceeds your expectations.
      </p>
      <p>
        Let's create something amazing together – <Link href="/custom">inquire about commission work</Link>.
      </p>

      <h2>Shipping</h2>
      <p>
        Orders ship within the Greater Toronto Area (GTA) with tracking. Originals are packed flat and framed-safe. Prints usually ship within two weeks.
      </p>

      <p>
        Help me to make your home a place that speaks your story of culture, love and inspires you every time you glance at it.
      </p>
      <p>
        Regards,<br />
        <strong>Vijaya</strong>
      </p>
    </div>
  );
}
