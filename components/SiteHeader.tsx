"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSelection } from "@/components/Selection";

const LINKS = [
  { href: "/", label: "Boutique" },
  { href: "/produk", label: "Collection" },
  { href: "/kontak", label: "Contact" },
];

export default function SiteHeader() {
  const path = usePathname();
  const { ids, setOpen } = useSelection();
  const [menu, setMenu] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tutup menu ponsel saat pindah halaman
  useEffect(() => setMenu(false), [path]);
  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) || undefined;

  return (
    <header className="site-head" data-overlay={path === "/" || undefined} data-menu={menu || undefined}>
      <a className="skip" href="#isi">Skip to content</a>
      <Link className="site-head__logo" href="/" aria-label="Nayyara, home">
        <img src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={96} height={50} />
      </Link>
      <nav className="site-head__nav" aria-label="Main">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} aria-current={current(l.href) && "page"}>
            {l.label}
          </a>
        ))}
      </nav>
      <button className="site-head__bag" type="button" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 7h11l-.9 10h-9.2zM7.5 7V5.5a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
        <span className="site-head__bag-label">Your selection</span>
        <span className="count" aria-label={`${ids.length} selected`}>{ids.length}</span>
      </button>
      <button className="site-head__toggle" type="button" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu((v) => !v)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d={menu ? "M5 5l10 10M15 5L5 15" : "M3 7h14M3 13h14"} stroke="currentColor" strokeWidth="1.3" /></svg>
      </button>
    </header>
  );
}
