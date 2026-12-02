import MukenaScene from "@/components/MukenaScene";

export default function Home() {
  return (
    <main className="flex h-screen flex-col">
      <header className="px-6 py-3 text-sm font-medium">
        Mukena 3D Try-On <span className="text-zinc-500">· Progress minggu 1</span>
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
