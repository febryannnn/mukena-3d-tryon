import type { Metadata, Viewport } from "next";
import Kit from "@/components/Kit";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nayyara: mukena dua potong dengan tampilan 3D", template: "%s | Nayyara" },
  description: "Katalog mukena Nayyara. Putar tiap warna dan motif dalam 3D, lalu tanyakan stok dan harganya.",
  openGraph: { title: "Nayyara: mukena dua potong", description: "Sebelas warna dan motif, bisa diputar dalam 3D.", type: "website", images: ["/stills/renda-sage-wajah.webp"] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/brand/nayyara-logo-clear.png" },
  other: { "site-kind": "other", "page-type": "product" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f1ea" };

// Warna dari logo Nayyara; huruf pilihan tim: Libre Baskerville (judul) dan Plus Jakarta Sans (teks).
const tokens = `:root{--p-bg:#f6f1ea;--p-surface:#ebe2d6;--p-ink:#2b1e15;--p-muted:#6b5b4d;--p-accent:#8f5a3a;--p-accent-ink:#f6f1ea;--p-action:#8f5a3a;--p-action-ink:#f6f1ea;--p-inv-bg:#2b1e15;--p-inv-surface:#372a21;--p-inv-ink:#f6f1ea;--p-inv-muted:#a39991;--p-inv-accent:#f6f1ea;--p-inv-accent-ink:#2b1e15;--p-inv-action:#f6f1ea;--p-inv-action-ink:#2b1e15;--font-display:"Libre Baskerville",Georgia,serif;--font-text:"Plus Jakarta Sans",system-ui,sans-serif;--display-weight:400;--display-tracking:-0.01em;--display-tracking-xl:-0.018em}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" data-type="product" data-radius="soft" data-buttons="arrow" data-motion="" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Plus+Jakarta+Sans:wght@400..700&display=swap" rel="stylesheet" />
        {/* eslint-disable @next/next/no-css-tags -- kit desain dimuat sebagai berkas biasa, urutannya penting */}
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        {/* eslint-enable @next/next/no-css-tags */}
        <style dangerouslySetInnerHTML={{ __html: tokens }} />
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)" }} />
      </head>
      <body>
        <SiteHeader />
        <main id="top">{children}</main>
        <SiteFooter />
        <Kit />
      </body>
    </html>
  );
}
