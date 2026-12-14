import type { Metadata } from "next";
import { Suspense } from "react";
import ContactForm from "@/components/ContactForm";
import FaqList from "@/components/FaqList";
import { findProduct } from "@/lib/products";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Kontak", description: "Tanyakan stok, ukuran, dan harga mukena Nayyara." };

async function PrefilledForm({ searchParams }: Pick<PageProps<"/kontak">, "searchParams">) {
  const { produk, pilihan } = await searchParams;
  const product = typeof produk === "string" && findProduct(produk) ? produk : "";
  const list = typeof pilihan === "string" ? pilihan.split(",").filter((x) => findProduct(x)) : [];
  return <ContactForm key={product + list.join()} product={product} list={list} />;
}

export default function ContactPage({ searchParams }: PageProps<"/kontak">) {
  const rows = [
    { label: "Shopee", value: SITE.shop, href: SITE.shopeeUrl },
    { label: "WhatsApp", value: SITE.whatsapp && `+${SITE.whatsapp}`, href: SITE.whatsapp && `https://wa.me/${SITE.whatsapp}` },
    { label: "Instagram", value: SITE.instagram && `@${SITE.instagram}`, href: SITE.instagram && `https://instagram.com/${SITE.instagram}` },
    { label: "Email", value: SITE.email, href: SITE.email && `mailto:${SITE.email}` },
    { label: "Alamat", value: SITE.address, href: "" },
  ].filter((r) => r.value);
  return (
    <>
    <div className="page contact" id="tanya">
      <div className="contact__intro">
        <p className="kicker">Kontak</p>
        <h1>Tanyakan apa saja tentang mukena kami.</h1>
        <p className="page-head__lede">Stok, ukuran, warna, atau harga. Kami membalas lewat chat {SITE.shop} di Shopee.</p>
        <dl className="contact__rows">
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>{r.href ? <a href={r.href} rel="noreferrer">{r.value}</a> : r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="contact__form">
        <Suspense fallback={<ContactForm product="" list={[]} />}>
          <PrefilledForm searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
    <FaqList />
    </>
  );
}
