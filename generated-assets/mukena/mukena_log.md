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

- v12 (3 foto referensi baru dari pengguna: pita abu, border bunga taupe, bordir khaki): UV kain dibentangkan dengan ABF (jahitan di tengah belakang, skala meter; telekung 2,37 x 1,20 m, rok 2,01 x 1,17 m, kotak-kotak uji tidak melar); hem naik 7,5 cm di samping; renda/garis/tali jadi node terpisah; bordir berlubang (alpha MASK) di hem dan sekeliling wajah sebagai mukena-bordir.glb; tekstur pita, border bunga (mengikuti garis hem di UV), taupe, khaki; web memilih tekstur per bagian dan trim dari variants.json. Cek tembus: 0 titik < 2 mm.
- v13 (masukan pengguna: pundak tidak real): profil TEL_PTS dibuat miring dari kepala (z 1,62) ke bahu (z 1,42) lalu melebar ke hem; jarak aman di pundak 1,8 cm (sebelumnya 3,2) sehingga kain bertumpu dekat bahu, tanpa "rak" datar setinggi dagu. Cek tembus: jarak terdekat 5,8 mm.
- v14 (masukan pengguna: terlalu gemuk, kurang mengikuti badan): TEL_PTS dirampingkan (hem 0,71 m dari 0,84 m; dada 0,49 m dari 0,55 m), tangan 2 derajat dari badan, jarak aman ke lengan 2,4 cm; kedalaman depan-belakang dihitung dari titik badan agar bahu tidak menembus tanpa melebarkan siluet depan; kerudung menempel sampai puncak (garis di dahi hilang). Cek tembus: jarak terdekat 1,6 mm, tidak ada yang menembus.
- v15 (foto referensi renda sage): telekung bawah dibuat ulang sebagai jubah bundar: garis kain dari pundak (z 1,50) ke hem oval sekitar lutut (depan 0,60, samping 0,66), dengan lipatan, lalu dijaga dari permukaan terluar badan+lengan dan rok, dan dihaluskan 4 kali. Renda tulle bermotif bunga di hem, jalur tengah depan (dagu ke hem), dahi, dan hem rok (mukena-bordir.glb). Pilihan bawaan baru: Renda sage (satin sage, rough 0,46). Percobaan tangan terentang dibatalkan atas permintaan pengguna (tangan tetap di bawah). Cek tembus: jarak terdekat 6,1 mm.
- v16 (masukan pengguna: bahu terlalu tinggi dan kotak): penyebab: kain bawah mulai dari cincin setinggi dagu yang sudah selebar bahu, dan dorongan anti-tembus mendatar membentuk rak + dinding. Diganti: tiap garis kain = selubung luar (tali kencang) dari samping kepala (z 1,62) ke hem, melewati titik terluar kepala, bahu, lengan, dan rok; di depan wajah dicampur dengan kerudung yang menempel. Tali kerudung disembunyikan di semua pilihan. Cek tembus: jarak terdekat 6,1 mm.
- v17 (permintaan pengguna): versi yang disetujui disimpan sebagai public/models/base_mukena.glb (+ base_mukena-bordir.glb); skrip versi itu di generated-assets/mukena/build_model_base_approved.py. Pose dari foto: base (tangan di bawah), terentang (foto renda sage, tangan 52 derajat, hem busur ke pergelangan), setengah (foto batik, tangan 32 derajat agak ke depan), mengembang (foto pink, hem lebar bergelombang). POSE=<id> pada build_model.py; tekstur dikunci 2,8 x 2,2 m; web: pemilih Pose dan Kain, GLB pose dimuat saat dipilih.
- v18 (masukan pengguna: tangan beda dari foto; rongga di wajah): pose mengatur lengan atas dan lengan bawah per sisi (siku), kiri-kanan boleh beda; hem membusur ke pergelangan kiri/kanan masing-masing (busur berdasar sudut). Kerudung menempel ke wajah sampai +-60 derajat dari depan (sebelumnya +-35), mengikuti kepala sampai puncak (tabel kepala sampai z 1,69), jarak ke kepala 1,3 cm. Cek tembus pose dasar: jarak terdekat 2,7 mm (dahi).
- v19 (masukan pengguna: ada benjolan di dada/samping dagu): daerah tempel wajah yang dilebarkan ikut berlaku di bawah dagu dan menarik kain ke bentuk kerudung lama. Diperbaiki: titik gantung kain per sudut (depan dari rahang 1,49 m, samping naik ke 1,62 m), di atasnya kerudung menempel, di bawahnya garis kencang; arah kain berputar pelan dari arah kepala ke arah hem (menghilangkan gembung di pose terentang). Dicek di 4 pose dari depan-atas dan samping.
- v20 (masukan pengguna: tonjolan dari rahang ke dada): lipatan tajam di batas kain depan (digantung dari dagu) dan samping (dari telinga). Diperbaiki: penghalusan melingkar (kernel ~+-3 cm, 5 kali, kuat di atas dan nol di hem) diikuti penjagaan anti-tembus; panel depan pose dasar dimundurkan (setengah tebal hem 0,24 dari 0,28). Dicek di 4 pose dari samping-depan dan depan.
- v21 (masukan pengguna: tonjolan di samping kepala sampai pundak): kain samping/belakang kini digantung dari puncak kepala (membungkus kepala, lepas landai), kain di bahu dilonggarkan (4 cm), busur hem kiri-kanan pose terentang disambung halus. Penghalusan melingkar yang lebih kuat dicoba dan dibatalkan (membuat kerah di pundak). Tersisa: lekuk tipis di tengah punggung pose terentang, undakan kecil di siku pose setengah. Belum di-commit.
- v22 (permintaan pengguna): kembali ke desain tangkapan layar (tangan di bawah, satin sage, renda tulle, tali kencang). Dibangun ulang dari build_model_base_approved.py (ukuran identik 5,416652 MB), disimpan sebagai base_mukena.glb (+bordir, +base_mukena.blend), read-only, hash di base_mukena.sha256. Percobaan pose dipindah ke generated-assets/experiments/poses/. Percobaan berikutnya lewat scripts/experiment.sh (salinan; env MUKENA_OUT). Pemilih pose di web disembunyikan selama hanya ada satu pose.

## Licenses
- Mannequin: "Mannequin" oleh Bui Hi, CC-BY-4.0, https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c
- Tekstur kain/renda/bunga: dibuat prosedural (tanpa lisensi pihak ketiga)
- AI: Claude Code (Anthropic), dicatat di AI_LOG.md

## Checkpoint
- Last completed step: v12 diekspor dan diuji di browser; belum direview pembaca baru
- Timestamp: 2026-12-02
