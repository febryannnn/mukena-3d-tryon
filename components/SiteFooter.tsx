"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";

export default function SiteFooter() {
  if (usePathname() === "/") return null; // butik 3D memakai seluruh layar
  return (
    <footer className="site-foot">
      <div className="site-foot__top">
        <div>
          <img src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={120} height={62} />
          <p className="site-foot__lede">Two-piece mukena in fifteen colours and prints. Shown in a virtual boutique, sold through {SITE.shop} on Shopee.</p>
        </div>
        <nav aria-label="Footer">
          <p className="kicker">Explore</p>
          <Link href="/">Boutique</Link>
          <Link href="/produk">Collection</Link>
          <Link href="/kontak">Contact</Link>
        </nav>
        <nav aria-label="Collection">
          <p className="kicker">Collection</p>
          <Link href="/produk/renda-sage">Sage Lace</Link>
          <Link href="/produk/bordir-khaki">Khaki Eyelet</Link>
          <Link href="/produk/pita-abu">Grey Ribbon</Link>
          <Link href="/produk/maroon">Maroon</Link>
        </nav>
      </div>
      <div className="site-foot__legal">
        <span>&copy; 2026 {SITE.name} · Fabric colours may differ slightly from your screen.</span>
        <span>
          <a href="https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c" rel="noreferrer">Mannequin by Bui Hi (CC-BY-4.0, modified)</a> · Garden and furniture assets from <a href="https://polyhaven.com" rel="noreferrer">Poly Haven</a> (CC0)
        </span>
      </div>
    </footer>
  );
}
