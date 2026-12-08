"use client";

import { useState, type FormEvent } from "react";
import { PRODUCTS } from "@/lib/products";
import { SITE } from "@/lib/site";

// Formulir tanya stok. Tanpa nomor/email toko (lib/site.ts) pesan hanya disusun untuk disalin:
// tidak ada yang dikirim, dan halaman mengatakannya apa adanya.
export default function ContactForm({ product, list }: { product: string; list: string[] }) {
  const [nama, setNama] = useState("");
  const [produk, setProduk] = useState(product);
  const [pesan, setPesan] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ nama?: boolean; pesan?: boolean }>({});
  const [copied, setCopied] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bad = { nama: !nama.trim(), pesan: !pesan.trim() };
    setErrors(bad);
    if (bad.nama || bad.pesan) {
      document.getElementById(bad.nama ? "f-nama" : "f-pesan")?.focus();
      return;
    }
    const names = [...new Set([...list, produk].filter(Boolean))].map((id) => PRODUCTS.find((p) => p.id === id)?.name).filter(Boolean);
    const text = `Hello ${SITE.name}, this is ${nama}.${names.length ? ` I’m interested in the ${names.join(", ")} mukena.` : ""}\n\n${pesan}`;
    if (SITE.whatsapp) window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    else if (SITE.email) window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent("Mukena enquiry")}&body=${encodeURIComponent(text)}`;
    else {
      setDraft(text);
      setCopied(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {list.length > 0 && (
        <div className="form__picked">
          <p className="kicker">Your selection</p>
          <p>{list.map((id) => PRODUCTS.find((p) => p.id === id)?.name).join(" · ")}</p>
        </div>
      )}
      <div className="field">
        <label htmlFor="f-nama">Name</label>
        <input id="f-nama" name="nama" type="text" autoComplete="name" value={nama} onChange={(e) => setNama(e.target.value)} aria-invalid={errors.nama || undefined} aria-describedby="f-nama-err" />
        <p className="field__error" id="f-nama-err" hidden={!errors.nama}>Please enter your name.</p>
      </div>
      <div className="field">
        <label htmlFor="f-produk">{list.length ? "Another piece (optional)" : "Which mukena?"}</label>
        <select id="f-produk" name="produk" value={produk} onChange={(e) => setProduk(e.target.value)}>
          <option value="">{list.length ? "None" : "General enquiry"}</option>
          {PRODUCTS.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
      <div className="field field--full">
        <label htmlFor="f-pesan">Your question</label>
        <textarea id="f-pesan" name="pesan" value={pesan} onChange={(e) => setPesan(e.target.value)} aria-invalid={errors.pesan || undefined} aria-describedby="f-pesan-err" />
        <p className="field__error" id="f-pesan-err" hidden={!errors.pesan}>Please write your question, for example about size or colour.</p>
      </div>
      <button className="btn btn--dark" type="submit">{SITE.whatsapp || SITE.email ? "Send enquiry" : "Compose message"}<span aria-hidden="true">→</span></button>
      <div className="form__status" role="status">
        {draft && (
          <>
            <p>Not sent yet. Copy this text and send it to {SITE.shop} in the Shopee chat.</p>
            <pre className="draft">{draft}</pre>
            <button type="button" className="chip" onClick={() => navigator.clipboard.writeText(draft).then(() => setCopied(true), () => setCopied(false))}>
              {copied ? "Copied" : "Copy message"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
