"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { findProduct } from "@/lib/products";

// "Pilihan Anda": daftar mukena yang ingin ditanyakan (bukan keranjang belanja; toko menjawab lewat chat).
// Disimpan di localStorage supaya tetap ada saat berpindah halaman.
type Ctx = { ids: string[]; has: (id: string) => boolean; toggle: (id: string) => void; remove: (id: string) => void; open: boolean; setOpen: (v: boolean) => void };
const SelectionContext = createContext<Ctx | null>(null);
const KEY = "nayyara-pilihan";

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- baca sekali dari penyimpanan peramban
      if (Array.isArray(saved)) setIds(saved.filter((x) => typeof x === "string" && findProduct(x)));
    } catch {}
  }, []);
  const save = useCallback((next: string[]) => {
    setIds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ids,
      has: (id) => ids.includes(id),
      toggle: (id) => save(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]),
      remove: (id) => save(ids.filter((x) => x !== id)),
      open,
      setOpen,
    }),
    [ids, open, save],
  );

  return (
    <SelectionContext.Provider value={value}>
      {children}
      <SelectionDrawer />
    </SelectionContext.Provider>
  );
}

export function useSelection() {
  const c = useContext(SelectionContext);
  if (!c) throw new Error("useSelection di luar SelectionProvider");
  return c;
}

function SelectionDrawer() {
  const { ids, remove, open, setOpen } = useSelection();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, setOpen]);

  return (
    <div className="drawer" data-open={open || undefined} aria-hidden={!open}>
      <button className="drawer__scrim" type="button" tabIndex={open ? 0 : -1} aria-label="Close selection" onClick={() => setOpen(false)} />
      <aside className="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="drawer-h">
        <header className="drawer__head">
          <p className="kicker">Your selection</p>
          <button className="icon-btn" type="button" tabIndex={open ? 0 : -1} aria-label="Close" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.3" /></svg>
          </button>
        </header>
        <h2 id="drawer-h" className="drawer__title">{ids.length ? `${ids.length} ${ids.length === 1 ? "piece" : "pieces"} selected` : "Nothing selected yet"}</h2>
        {ids.length ? (
          <ul className="drawer__list">
            {ids.map((id) => {
              const p = findProduct(id)!;
              return (
                <li key={id}>
                  <img src={`/stills/${id}-penuh.webp`} alt="" width={90} height={120} />
                  <div>
                    <p className="kicker">{p.series}</p>
                    <Link className="drawer__name" href={`/produk/${id}`} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>{p.name}</Link>
                    <button className="text-btn" type="button" tabIndex={open ? 0 : -1} onClick={() => remove(id)}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">Choose &ldquo;Add to selection&rdquo; on the pieces you like, then ask about them all at once.</p>
        )}
        <div className="drawer__foot">
          <Link className="btn btn--dark btn--block" href={`/kontak?pilihan=${ids.join(",")}#tanya`} tabIndex={open ? 0 : -1} aria-disabled={!ids.length || undefined} onClick={() => setOpen(false)}>
            Enquire about these
            <span aria-hidden="true">→</span>
          </Link>
          <p className="fineprint">Sent as an enquiry, not an order.</p>
        </div>
      </aside>
    </div>
  );
}
