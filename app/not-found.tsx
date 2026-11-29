import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="page page--narrow">
      <h1 className="page-title">That painting isn't on the wall.</h1>
      <p className="lede">It may have been taken down or the link is mistyped.</p>
      <p>
        <Link href="/" className="btn btn--inline">
          Back to the gallery
        </Link>
      </p>
    </div>
  );
}
