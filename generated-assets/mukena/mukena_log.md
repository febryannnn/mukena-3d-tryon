# Mukena dua potong — Production Log

## Config
- Type: prop berpakaian (garmen pada mannequin), untuk web Three.js
- Target: glTF/GLB, tanpa Draco, < 10 MB. Tier: balanced (soft; ~230k tris karena lipit hem + solidify, dicatat)
- Style: realistis ringan. Mode: auto. Storage: compact. Backend AI: none (scripted)
- Output: `public/models/mukena.glb`; kerja di `generated-assets/mukena/`

## Reference Image
- references/mukena-dua-potong-abu.png, mukena-dua-potong-hijau.webp (bentuk), mukena-motif-pink.webp (motif alternatif)
- Brief: telekung jubah A-line menyatu dengan kerudung, bukaan wajah, hem ~lutut dengan renda + lipit + 2 garis; rok terpisah A-line sampai lantai; tanpa lengan; tangan turun
- Visual comparison: close match pada siluet (tenda lurus dari kepala ke hem)

## Intent (sebelum build)
- Palet: kain abu lembut (utama), renda krem (aksen), kulit mannequin netral. Motif bunga pink sebagai alternatif tekstur.
- Material: mat_kain (rough 0.88, tenunan), mat_renda (rough 0.8, eyelet), mat_mannequin
- Finishes: lipit 48 di hem, renda bergigi 64, dua garis krem, tali kerudung di belakang kepala, lipatan halus

## Source
- Scripted (Blender 5.3 headless, `scripts/build_model.py`); mannequin dari Sketchfab

## Pipeline
- Import: mannequin 1,77 m -> diskalakan 0,9604 ke 1,70 m, kaki z=0, lengan diturunkan 5 derajat
- Cleanup: remove_doubles 0,5 mm pada mannequin, normal dihitung ulang pada kain
- Build v1-v4: tenda bulat -> tenda lurus (profil dari titik acuan + syarat bebas-tembus). Cek tembus: 6 dan 5 titik < 2 mm dari kain, tak ada tembus nyata
- Review round 1 (review/round1.png, round1_clay.png; pembaca baru), cacat: (1) tali kerudung kaku melayang, ujungnya mencuat; (2) bukaan wajah terlalu besar, tepi kasar; (3) renda tanpa pola, gigi segitiga; (4) telekung kaku tanpa lipatan; (5) hood terlalu tinggi; (6) kain terlalu gelap; (7) hem rok bersegi.
  Perbaikan v5: tali menempel ke kain (offset 5,5 mm) dan mulai di tepi bukaan; bukaan 0,22 x 0,13 m dengan tepi dihaluskan; renda 768 segmen, scallop bulat, eyelet lebih besar; lipit 0,026; lipatan 0,014+0,06; hood -1,3 cm; warna kain lebih terang, rough 0,7; rok 320 segmen; sisi depan-belakang hem 0,38.
- Review round 2 (review/round2*.png; pembaca baru), cacat berat: telekung kaku seperti kerucut; bukaan wajah seperti lubang tanpa bingkai; tali kerudung lurus dan melayang; tumpukan hem menonjol seperti tepi.
  Perbaikan v6: lipatan besar (drape) bahu ke hem; hem bergelombang; kain mengerut + kerutan di belakang kepala sepanjang tali; tali turun ke tengkuk dan menempel; bukaan 0,20 x 0,13 m dengan bingkai gulung; renda putih setinggi 5 cm; garis hem dipipihkan; rok dilebarkan (hem 0,46).
  Tidak dikerjakan (diperdebatkan): bercak bayangan di bawah hem (derau bayangan, bukan geometri); bidang pucat di samping wajah (bagian kepala mannequin tanpa rambut).
- Review round 3 (review/round3*.png; pembaca baru), cacat berat: bahu/hood seperti dua bentuk terpisah; punggung tanpa lipatan dalam; tali putus-putus (tekstur eyelet) dan tipis; hem terlalu tinggi (~64 cm); rok terlalu mengembang.
  Perbaikan v7: profil bahu-hood dihaluskan; lipatan vertikal dalam (9) di punggung dan badan; hem turun ke 0,53 m dan lebih panjang di belakang; tali tebal 5,5 mm satu warna polos; lipit tidak seragam; rok hem 0,42.
  Round 4 belum dibaca pembaca baru. Hasil cek tembus v7: telekung 2 titik < 2 mm, rok 4 titik (-0,5 mm), tak ada tembus berarti.
- Review round 4 (review/round4*.png; pembaca baru), masih menolak: tali tampak batang melintang dengan ujung mencuat; bukaan wajah seperti lubang; telekung kerucut kaku; renda bergigi tajam; warna gelap kebiruan (dari pencahayaan sheet).
  Perbaikan v8: ujung tali menyusup ke kain (taper), bukaan 0,22 x 0,14 m dengan rim lebih tipis, scallop renda lebih halus (pangkat 1,6). Dilihat sendiri dari close-up hem dan wajah: scallop dan flounce terbaca baik.
  Tidak dikerjakan: kerucut masih relatif halus dibanding foto (batas pendekatan prosedural; draping fisika perlu simulasi kain); warna sheet gelap = pencahayaan alat, bukan material (kain abu terang di render Workbench).
  Berhenti di round 4 atas pilihan pengguna; v8 belum dibaca pembaca baru.
- Eksperimen simulasi kain (Blender cloth, 80-110 frame, 6-17 menit): GAGAL. Kain menggumpal jadi kolom kusut (kompresi tangensial), tembus hingga 10,7 mm. Skrip disimpan di generated-assets/mukena/build_model_sim_gagal.py; tidak dipakai. Kembali ke v8 statis.
- v9 (masukan pengguna: mukena kebesaran, kepala tidak menyatu dengan kain): telekung hem 0,82 m (dari 1,1), rok hem 0,66 m; profil kerudung = lebar/kedalaman kepala + 1,1 cm; peralihan bahu landai; rok memberi ruang untuk tangan. Percobaan menarik kain ke permukaan kepala per-titik (raycast) dibuang: kusut di pelipis. Cek tembus: 0 titik < 2 mm pada telekung dan rok.
- Tepi bukaan mengikuti kontur wajah (permintaan pengguna), 3 percobaan, semua dibuang: (a) bukaan bentuk telur + tarik kain tepi ke kulit lewat raycast: tepi robek, leher terbuka; (b) tabel kontur kepala per sudut dipakai sebagai bentuk awal kerudung: kain menyusut jadi topi, tembus 10-50 mm; (c) idem dengan rentang z lebih sempit: sama. Penyebab dasar: wajah mannequin berdetail (hidung, alis, telinga) dan penampang kerudung tabung; perlu kepala mannequin yang halus. Skrip: generated-assets/mukena/build_model_kontur_wajah_gagal.py. Dikembalikan ke v9.
- v10 (referensi hijab dari pengguna: kain ketat di dahi, pipi, bawah dagu): kerudung menempel ke kontur kepala yang dihaluskan 10x (tabel jarak per z dan sudut, offset 1,8 cm), kuat di depan (sampai z 1,42) dan mulai z 1,53 di samping agar bahu tetap tertutup; bukaan 0,19 x 0,13 m. Cek tembus: 7 titik < 2 mm di dahi (min 0,4 mm), tidak ada tembus nyata.
- v11 (permintaan pengguna: bagian bawah rapat ke dagu, hanya wajah terlihat): dagu diukur dari mesh (z=1,495, bukan 1,40); bukaan 0,16 x 0,13 m dari dagu ke dahi; kain di bawah dagu jatuh dari garis dagu; bingkai gulung bermanik dibuang; tali kerudung dipindah ke belakang kepala (z 1,53, turun 7,5 cm di tengkuk). Cek tembus 0 titik < 2 mm.
- Export: GLB tanpa Draco, ~7,1 MB

## Licenses
- Mannequin: "Mannequin" oleh Bui Hi, CC-BY-4.0, https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c
- Tekstur kain/renda/bunga: dibuat prosedural (tanpa lisensi pihak ketiga)
- AI: Claude Code (Anthropic), dicatat di AI_LOG.md

## Checkpoint
- Last completed step: v9 diekspor setelah masukan pengguna; belum direview pembaca baru
- Timestamp: 2026-12-02
