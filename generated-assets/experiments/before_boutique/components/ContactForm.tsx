"use client";

import { useState, type FormEvent } from "react";
import { PRODUCTS } from "@/lib/products";
import { SITE } from "@/lib/site";

// Formulir tanya stok. Tanpa nomor/email toko (lib/site.ts) pesan hanya disusun untuk disalin:
// tidak ada yang dikirim, dan halaman mengatakannya apa adanya.
export default function ContactForm({ product }: { product: string }) {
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
    const nm = PRODUCTS.find((p) => p.id === produk)?.name;
    const text = `Halo ${SITE.name}, saya ${nama}.${nm ? ` Saya tertarik dengan mukena ${nm}.` : ""}\n\n${pesan}`;
    if (SITE.whatsapp) window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    else if (SITE.email) window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent("Pertanyaan mukena")}&body=${encodeURIComponent(text)}`;
    else {
      setDraft(text);
      setCopied(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="f-nama">Nama</label>
        <input id="f-nama" name="nama" type="text" autoComplete="name" value={nama} onChange={(e) => setNama(e.target.value)} aria-invalid={errors.nama || undefined} aria-describedby="f-nama-err" />
        <p className="field__error" id="f-nama-err" hidden={!errors.nama}>Tulis nama Anda.</p>
      </div>
      <div className="field">
        <label htmlFor="f-produk">Mukena yang ditanyakan</label>
        <select id="f-produk" name="produk" value={produk} onChange={(e) => setProduk(e.target.value)}>
          <option value="">Pertanyaan umum</option>
          {PRODUCTS.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
      <div className="field field--full">
        <label htmlFor="f-pesan">Pertanyaan</label>
        <textarea id="f-pesan" name="pesan" value={pesan} onChange={(e) => setPesan(e.target.value)} aria-invalid={errors.pesan || undefined} aria-describedby="f-pesan-err" />
        <p className="field__error" id="f-pesan-err" hidden={!errors.pesan}>Tulis pertanyaan Anda, misalnya ukuran atau warna.</p>
      </div>
      <div className="btn-row">
        <button className="btn btn--primary" type="submit">{SITE.whatsapp || SITE.email ? "Kirim pertanyaan" : "Susun pesan"}</button>
      </div>
      <div className="form__status" role="status">
        {draft && (
          <>
            <p>Pesan belum terkirim. Salin teks ini, lalu kirim lewat chat toko {SITE.shop} di Shopee.</p>
            <pre className="draft">{draft}</pre>
            <button type="button" className="chip" onClick={() => navigator.clipboard.writeText(draft).then(() => setCopied(true), () => setCopied(false))}>
              {copied ? "Tersalin" : "Salin pesan"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
