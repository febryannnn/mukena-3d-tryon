/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- lihat components/Kit.tsx */
import Arrow from "./Arrow";
import { SITE } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="footer closing" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">Tanyakan stok dan harga mukena</h2>
            <p>Sebut nama warnanya, kami jawab lewat chat toko {SITE.shop} di Shopee.</p>
          </div>
          <a className="btn btn--primary btn--xl btn--wide" href="/kontak#tanya">Tanyakan stok<Arrow /></a>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-4">
              <a className="nav__logo" href="#top" aria-label="Nayyara, ke atas">
                <img className="brand-logo" src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={100} height={52} />
              </a>
              <p className="footer__lede">Mukena dua potong, dalam 11 warna dan motif.</p>
            </div>
            <div className="span-3 footer__col">
              <h3>Produk</h3>
              <ul>
                <li><a href="/produk">Semua mukena</a></li>
                <li><a href="/produk/renda-sage">Sage Renda</a></li>
                <li><a href="/produk/pita-abu">Pita Abu</a></li>
              </ul>
            </div>
            <div className="span-3 footer__col">
              <h3>Toko</h3>
              <ul>
                <li><a href="/">Home</a></li>
                <li><a href="/kontak">Contact Us</a></li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>&copy; 2026 {SITE.name}. Warna asli kain bisa sedikit berbeda dari layar.</span>
            <a className="credits" href="https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c" rel="noreferrer">
              Mannequin oleh Bui Hi, CC-BY-4.0, dimodifikasi
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
