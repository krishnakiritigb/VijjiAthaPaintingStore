import Link from 'next/link';
import { config } from '@/lib/config';
import { CartLink, CurrencyToggle } from './HeaderControls';

export function Header() {
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        {config.siteName}
      </Link>
      <nav aria-label="Main" className="nav">
        <Link href="/" className="nav-link">
          Gallery
        </Link>
        <Link href="/custom" className="nav-link">
          Custom work
        </Link>
        <Link href="/about" className="nav-link">
          About
        </Link>
        <CartLink />
        <CurrencyToggle />
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p>
        © {new Date().getFullYear()} {config.siteName}. Shipping available in the Greater Toronto Area (GTA).
      </p>
      <p>
        {config.contactEmail ? <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a> : null}
        {config.mock ? <span className="demo-note"> Showing demo paintings until Google Drive is connected.</span> : null}
      </p>
    </footer>
  );
}
