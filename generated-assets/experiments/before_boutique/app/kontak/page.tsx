import type { Metadata } from "next";
import { Suspense } from "react";
import ContactForm from "@/components/ContactForm";
import { findProduct } from "@/lib/products";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact Us", description: "Tanyakan stok, ukuran, dan harga mukena Nayyara." };

// ?produk=<id> dibaca di dalam Suspense supaya sisa halaman tetap bisa dirender di muka
async function PrefilledForm({ searchParams }: Pick<PageProps<"/kontak">, "searchParams">) {
  const { produk } = await searchParams;
  const product = typeof produk === "string" && findProduct(produk) ? produk : "";
  return <ContactForm key={product} product={product} />;
}

export default function ContactPage({ searchParams }: PageProps<"/kontak">) {
  // hanya kontak yang sudah diisi di lib/site.ts yang ditampilkan
  const rows = [
    { label: "Shopee", value: SITE.shop, href: SITE.shopeeUrl },
    { label: "WhatsApp", value: SITE.whatsapp && `+${SITE.whatsapp}`, href: SITE.whatsapp && `https://wa.me/${SITE.whatsapp}` },
    { label: "Instagram", value: SITE.instagram && `@${SITE.instagram}`, href: SITE.instagram && `https://instagram.com/${SITE.instagram}` },
    { label: "Email", value: SITE.email, href: SITE.email && `mailto:${SITE.email}` },
    { label: "Alamat", value: SITE.address, href: "" },
  ].filter((r) => r.value);
  return (
    <section className="section" id="tanya" aria-labelledby="kontak-h">
      <div className="wrap grid grid--top">
        <div className="span-5">
          <div className="section-head">
            <h1 id="kontak-h">Contact Us</h1>
            <p>Tanyakan stok, ukuran, atau harga satu dari 11 mukena Nayyara.</p>
          </div>
          <ul className="rows rows--spec">
            {rows.map((r) => (
              <li key={r.label}>
                <span className="rows__name">{r.label}</span>
                <span className="rows__value">{r.href ? <a href={r.href} rel="noreferrer">{r.value}</a> : r.value}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="span-6 start-7">
          <Suspense fallback={<ContactForm product="" />}>
            <PrefilledForm searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
