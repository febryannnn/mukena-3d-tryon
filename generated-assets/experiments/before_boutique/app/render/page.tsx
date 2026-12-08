import type { Metadata } from "next";
import StillStudio from "@/components/StillStudio";

// Halaman alat: dipakai scripts/render-stills.mjs untuk memotret model 3D. Bukan bagian situs.
export const metadata: Metadata = { title: "Render", robots: { index: false, follow: false } };

export default function RenderPage() {
  return <StillStudio />;
}
