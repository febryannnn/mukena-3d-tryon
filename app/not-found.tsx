import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return (
    <div className="page">
      <div className="page-head">
        <p className="kicker">404</p>
        <h1>Halaman ini tidak ada di koleksi.</h1>
        <p className="page-head__lede">Tautannya mungkin sudah lama atau salah ketik.</p>
      </div>
      <Link className="btn btn--dark" href="/produk">
        Lihat koleksi <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
