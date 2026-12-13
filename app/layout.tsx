import type { Metadata, Viewport } from "next";
import { SelectionProvider } from "@/components/Selection";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nayyara · The Virtual Boutique", template: "%s · Nayyara" },
  description: "Step into the Nayyara virtual boutique: see our two-piece mukena in 3D, try every colour, then ask about stock and price.",
  openGraph: { title: "Nayyara · The Virtual Boutique", description: "Five mukena prints, each in six colours, shown in a 3D boutique.", type: "website", images: ["/stills/bassamah-original-wajah.webp"] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/brand/nayyara-logo-clear.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f4efe7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- app router: dimuat sekali di tata letak akar */}
        <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Plus+Jakarta+Sans:wght@300..600&display=swap" rel="stylesheet" />
      </head>
      <body>
        <SelectionProvider>
          <SiteHeader />
          <main id="isi">{children}</main>
          <SiteFooter />
        </SelectionProvider>
      </body>
    </html>
  );
}
