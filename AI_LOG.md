# Log Penggunaan AI

| Tanggal | AI | Bagian | Keterangan |
|---|---|---|---|
| 2026-12-02 | Claude Code (Anthropic) | Setup Next.js, `MukenaScene.tsx`, `placeholder.ts`, `loadModel.ts`, README | Scaffold dan scene dasar minggu 1; ditinjau dan diuji oleh tim |
| 2026-12-02 | Claude Code (Anthropic) | `scripts/build_model.py`, `mukena.glb` | Script Blender untuk membersihkan mannequin dan membuat mukena prosedural |
| 2026-12-02 | Claude Code (Anthropic) | `scripts/make_variants.py`, `public/models/mukena-*.glb`, `public/textures/*.png` | Varian warna dan motif: salinan GLB dengan tekstur `mat_kain` diganti (hijau, navy, maroon, krem, bunga pink, bunga ungu); tekstur dibuat prosedural |
| 2026-12-02 | Claude Code (Anthropic) | `components/MukenaScene.tsx` (pemilih warna dan motif) | Tombol yang menukar tekstur `mat_kain` saat runtime; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `scripts/build_model.py` (UV dibentangkan, hem naik di samping, renda/garis/tali terpisah, bordir), `scripts/make_variants.py` (tekstur pita, border bunga, bordir; `variants.json`), `components/MukenaScene.tsx` | Tiga pilihan baru mengikuti foto referensi mukena dari pengguna; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `scripts/build_model.py` (telekung jubah bundar, renda di hem/depan/dahi/rok), `scripts/make_variants.py` (satin sage, renda tulle), `components/MukenaScene.tsx` (tekstur renda per pilihan) | Pilihan "Renda sage" mengikuti foto referensi pengguna; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `scripts/build_model.py` (pose), `scripts/make_variants.py` (poses.json, tekstur per pose), `components/MukenaScene.tsx` (pemilih pose) | Empat pose dari foto referensi pengguna; `base_mukena.glb` disimpan; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `lib/stage.ts`, `components/MukenaScene.tsx` (pencahayaan, latar, bahan kain) | Rig cahaya ala studio foto, tiga latar, sheen kain; rujukan three.js docs dan panduan lighting fashion; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `lib/stage.ts` (ruang butik 4 tembok, papan logo), `app/page.tsx` (logo di header), `public/brand/nayyara-logo.png` | Logo Nayyara dari gambar pengguna; diuji di browser |
| 2026-12-06 | Claude Code (Anthropic) | `scripts/make_variants.py` (peta normal/roughness kain, normal renda), `components/MukenaScene.tsx` (normalMap/roughnessMap) | Tekstur PBR kain prosedural; kekuatan relief disetel dari tangkapan layar |
| 2026-12-06 | Claude Code (Anthropic) | `lib/props.ts`, `lib/stage.ts`, `components/MukenaScene.tsx` (perabotan dan hiasan photoshoot, tombol Perabotan) | Properti prosedural; dicek di browser dari beberapa sudut |
