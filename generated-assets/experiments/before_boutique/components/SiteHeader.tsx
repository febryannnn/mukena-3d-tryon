"use client";

/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- lihat components/Kit.tsx */
import { usePathname } from "next/navigation";
import Arrow from "./Arrow";

export default function SiteHeader() {
  const path = usePathname();
  const current = (href: string) => ((href === "/" ? path === "/" : path.startsWith(href)) ? ("page" as const) : undefined);
  return (
    <header className="nav">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">Lewati ke isi</a>
        <a className="nav__logo" href="/" aria-label="Nayyara, beranda">
          <img className="brand-logo" src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={77} height={40} />
        </a>
        <nav className="nav__links" aria-label="Utama">
          <div className="nav__item">
            <a className="nav__link" href="/" aria-current={current("/")}>Home</a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="/produk" aria-current={current("/produk")}>
              Produk{" "}
              <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-3">
                  <p className="t-label">Renda dan bordir</p>
                  <a href="/produk/renda-sage">Sage Renda<span>Satin, renda tulle bunga</span></a>
                  <a href="/produk/bordir-khaki">Khaki Bordir<span>Satin, bordir berlubang</span></a>
                </div>
                <div className="menu-col span-3">
                  <p className="t-label">Motif</p>
                  <a href="/produk/pita-abu">Pita Abu<span>Pita putih tersebar</span></a>
                  <a href="/produk/border-taupe">Taupe Bunga<span>Border bunga di hem</span></a>
                  <a href="/produk/floral-pink">Bunga Pink<span>Bunga kecil merah muda</span></a>
                </div>
                <a className="menu-card span-3 start-10" href="/produk">
                  <div className="panel">
                    <img className="frame__img" src="/stills/pita-abu-kain.webp" alt="Motif pita pada kain abu" />
                  </div>
                  <span className="t-card">Semua mukena</span>
                  <span className="t-small muted">Sebelas warna dan motif</span>
                </a>
              </div>
            </div>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="/kontak" aria-current={current("/kontak")}>Contact Us</a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="btn btn--primary" href="/kontak#tanya">Tanyakan stok<Arrow /></a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}
