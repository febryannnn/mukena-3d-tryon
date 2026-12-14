import type { Metadata } from "next";
import CompareView from "@/components/CompareView";

export const metadata: Metadata = { title: "Bandingkan", description: "Bandingkan beberapa mukena Nayyara berdampingan: motif, bahan, harga, dan ukuran." };

export default function ComparePage() {
  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">Bandingkan</p>
        <h1>Lihat beberapa pilihan berdampingan.</h1>
        <p className="page-head__lede">Pilih sampai tiga mukena dari daftar pilihanmu, lalu bandingkan motif, bahan, harga, dan ukuran yang cocok.</p>
      </header>
      <CompareView />
    </div>
  );
}
