"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { usePathname } from "next/navigation";
import { MOTIFS } from "@/lib/motifs";
import { SITE } from "@/lib/site";

export default function SiteFooter() {
  if (usePathname() === "/") return null; // butik 3D memakai seluruh layar
  return (
    <footer className="site-foot">
      <div className="site-foot__top">
        <div>
          <img src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={120} height={62} />
          <p className="site-foot__lede">Mukena dua potong dalam lima motif, masing-masing enam warna. Ditampilkan di butik virtual, dijual lewat {SITE.shop} di Shopee.</p>
        </div>
        <nav aria-label="Footer">
          <p className="kicker">Jelajahi</p>
          <Link href="/">Butik</Link>
          <Link href="/produk">Koleksi</Link>
          <Link href="/kontak">Kontak</Link>
        </nav>
        <nav aria-label="Koleksi">
          <p className="kicker">Koleksi</p>
          {MOTIFS.map((m) => (
            <Link key={m.id} href={`/produk/${m.id}-${m.colours[0].id}`}>{m.label}</Link>
          ))}
        </nav>
      </div>
      <div className="site-foot__legal">
        <span>&copy; 2026 {SITE.name} · Warna kain bisa sedikit berbeda dari layarmu.</span>
        <span>
          <a href="https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c" rel="noreferrer">Manekin oleh Bui Hi (CC-BY-4.0, dimodifikasi)</a> · Aset taman dan perabot dari <a href="https://polyhaven.com" rel="noreferrer">Poly Haven</a> (CC0)
        </span>
      </div>
    </footer>
  );
}
