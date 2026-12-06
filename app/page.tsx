import Image from "next/image";
import MukenaScene from "@/components/MukenaScene";

export default function Home() {
  return (
    <main className="flex h-screen flex-col">
      <header className="flex items-center gap-3 px-6 py-2 text-sm font-medium">
        <span className="rounded-md bg-white px-2 py-1 shadow-sm">
          <Image src="/brand/nayyara-logo.png" alt="Nayyara, Simplicity Choice" width={96} height={50} priority />
        </span>
        <span>
          Mukena 3D Try-On <span className="text-zinc-500">· Progress minggu 1</span>
        </span>
      </header>
      <div className="min-h-0 flex-1">
        <MukenaScene />
      </div>
      <p className="px-6 py-2 text-xs text-zinc-500">
        Seret untuk memutar, scroll untuk zoom, klik kanan untuk menggeser. 
      </p>
      <p className="px-6 pb-3 text-[11px] text-zinc-400">
        Mannequin: &quot;Mannequin&quot; oleh Bui Hi (sketchfab.com/BuiHi), lisensi CC-BY-4.0, dimodifikasi.
      </p>
    </main>
  );
}
