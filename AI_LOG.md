# Log Penggunaan AI

| Tanggal | AI | Bagian | Keterangan |
|---|---|---|---|
| 2026-12-02 | Claude Code (Anthropic) | Setup Next.js, `MukenaScene.tsx`, `placeholder.ts`, `loadModel.ts`, README | Scaffold dan scene dasar minggu 1; ditinjau dan diuji oleh tim |
| 2026-12-02 | Claude Code (Anthropic) | `scripts/build_model.py`, `mukena.glb` | Script Blender untuk membersihkan mannequin dan membuat mukena prosedural |
| 2026-12-02 | Claude Code (Anthropic) | `scripts/make_variants.py`, `public/models/mukena-*.glb`, `public/textures/*.png` | Varian warna dan motif: salinan GLB dengan tekstur `mat_kain` diganti (hijau, navy, maroon, krem, bunga pink, bunga ungu); tekstur dibuat prosedural |
| 2026-12-02 | Claude Code (Anthropic) | `components/MukenaScene.tsx` (pemilih warna dan motif) | Tombol yang menukar tekstur `mat_kain` saat runtime; diuji di browser |
