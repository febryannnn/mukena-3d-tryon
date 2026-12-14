import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="page">
      <div className="page-head">
        <p className="kicker">404</p>
        <h1>This page is not in the collection.</h1>
        <p className="page-head__lede">The link may be old or mistyped.</p>
      </div>
      <Link className="btn btn--dark" href="/produk">
        View the collection <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
