# Brief untuk /kiln: Mukena dua potong

**Tujuan:** model 3D mukena dua potong untuk web (Three.js), dipasang pas pada mannequin.

**Foto referensi (folder ini):**
- `mukena-dua-potong-abu.png`: telekung jubah lebar A-line, hijab diikat tali di belakang kepala, hem berenda + lipit di ujung, rok terpisah sampai lantai.
- `mukena-dua-potong-hijau.webp`: telekung menutup sampai di bawah pinggul, dua garis hitam dan renda hitam di hem, wajah terbuka rapat oleh hijab.
- `mukena-motif-pink.webp`, `mukena-render-pink.png`: versi terusan bermotif bunga pink (referensi motif dan lengan).

**Mannequin:** `../assets-src/mannequin/scene.gltf` (Sketchfab, CC-BY-4.0, Bui Hi). Script `../scripts/build_model.py` sudah membersihkan dan mem-bake pose, lalu membuat gaun prosedural. Pakai itu sebagai titik awal; versi sekarang terlalu mirip gaun terusan.

**Syarat keluaran (.glb di `../public/models/mukena.glb`, < 10 MB):**
- Node bernama: `mannequin`, `mukena_telekung`, `mukena_rok` (opsional `mukena_renda`).
- Tiap bagian kain punya UV rapi dan material `mat_kain` (tekstur bisa diganti untuk fitur ganti motif).
- Satuan meter, tinggi mannequin sekitar 1,7 m, kaki di z = 0 (Blender), Y-up saat ekspor.
- Tanpa Draco (Three.js belum memakai DRACOLoader), kecuali ditambahkan.

**Bentuk yang diharapkan:**
- Telekung: kerudung menyatu dengan jubah, membuka di wajah, lebar di bagian bawah, hem sampai sekitar lutut/betis, ada renda dan lipit di ujung.
- Rok: terpisah, A-line, dari pinggang sampai lantai.
- Lengan tidak diperlukan (tertutup telekung); tangan turun di sisi badan.

**Lisensi:** cantumkan kredit Bui Hi (CC-BY-4.0) dan catat penggunaan AI di `../AI_LOG.md`.
