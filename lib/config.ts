// konfigurasi semua scene Three.js di satu tempat: ubah angka, warna, posisi, atau path di sini, simpan, dan hasilnya langsung terlihat
// satuan panjang meter, sudut radian, warna hex; tiap bagian menyebut file yang memakainya

// BUTIK (halaman Home): kamera, layar, tombol suasana (components/Boutique.tsx)

// kamera butik: fov layar lebar / layar tegak (pandangan lebih lebar), batas dekat-jauh
export const BOUTIQUE_CAMERA = { fov: 50, portraitFov: 66, portraitBelowAspect: 0.8, near: 0.05, far: 400 };
// batas pixel ratio supaya ringan di layar retina
export const BOUTIQUE_MAX_PIXEL_RATIO = 1.75;
// langkah waktu maksimum per frame (detik), supaya animasi tidak melompat setelah tab tertunda
export const MAX_FRAME_DT = 0.05;
// penanda "+" hanya tampil bila manekin sedekat ini (meter)
export const PIN_MAX_DISTANCE = 13;
// durasi animasi masuk setelah selesai dimuat (ms)
export const ENTER_DURATION = 900;

// tombol pilihan suasana
export const ATMOSPHERE_BUTTONS: { id: Atmosphere | "auto"; label: string; icon: string }[] = [
  { id: "pagi", label: "Siang", icon: "☀" },
  { id: "senja", label: "Senja", icon: "◐" },
  { id: "malam", label: "Malam", icon: "☾" },
  { id: "auto", label: "Otomatis", icon: "" },
];

// BUTIK (halaman Home): ruang, tekstur, stasiun kamera, manekin, perabot, lampu, bayangan, suasana, cara berjalan (lib/boutique.ts)

export type Atmosphere = "pagi" | "senja" | "malam";
export type View = { pos: [number, number, number]; look: [number, number, number] };

// ukuran ruang
export const ROOM = { halfWidth: 6, windowZ: -8, entranceZ: 9.5, height: 5.2 };
export const ROOM_LENGTH = ROOM.entranceZ - ROOM.windowZ;
export const ROOM_CENTER_Z = (ROOM.windowZ + ROOM.entranceZ) / 2;

// path tekstur dan HDR
export const TEXTURE_PATHS = {
  interior: (name: string, map: string, res: string) => `/textures/interior/${name}_${map}_${res}.webp`,
  daySkyHdr: "/textures/garden_1k.hdr",
  logo: "/brand/nayyara-logo-clear.png",
};

// tekstur PBR Poly Haven (nama, resolusi) dan pengulangannya [x, y] per permukaan
export const PBR = {
  floor: { name: "marble_01", res: "2k", repeat: [4, 5.8] },
  plaster: { name: "white_plaster_02", res: "1k" },
  velvet: { name: "velour_velvet", res: "1k", repeat: [2, 6] },
} as const;
export const PLASTER_REPEAT = {
  frontWall: [6, 2.6],
  sideWall: [8.75, 2.6],
  // ExtrudeGeometry tembok jendela memakai UV dalam meter
  windowWall: [0.5, 0.5],
  ceiling: [6, 8.75],
} as const;

// stasiun kamera: teks keterangan dan posisi/arah pandang
export const STATIONS = [
  { id: "salon", label: "Salon", kicker: "01 — Salon", title: "Setiap mukena punya cerita.", body: "Ketuk penanda untuk melihat lebih dekat.", view: { pos: [0.2, 1.65, 9.0], look: [0, 1.3, -1.5] } },
  { id: "renda", label: "Motif", kicker: "02 — Motif", title: "Dibuat untuk dilihat dari dekat.", body: "Bassamah dan Chandani, bunga demi bunga.", view: { pos: [-1.1, 1.55, 3.1], look: [-4.4, 1.2, -1.2] } },
  { id: "polos", label: "Polos & Motif", kicker: "03 — Polos & Motif", title: "Warna tenang, setiap hari.", body: "Tazzana polos di samping Daniyah warna navy.", view: { pos: [1.1, 1.55, 3.1], look: [4.4, 1.2, -1.2] } },
  { id: "duduk", label: "Ruang Duduk", kicker: "04 — Ruang Duduk", title: "Silakan duduk, tak perlu terburu-buru.", body: "Bersantailah di bawah lampu kristal.", view: { pos: [-0.6, 1.7, 2.0], look: [4.6, 1.85, 6.6] } },
  { id: "taman", label: "Taman", kicker: "05 — Taman", title: "Jendela menuju masjid.", body: "Lihat di siang hari, senja, atau malam.", view: { pos: [0, 1.6, -4.4], look: [0, 3.2, -40] } },
] as const satisfies readonly { id: string; label: string; kicker: string; title: string; body: string; view: View }[];
export type StationId = (typeof STATIONS)[number]["id"];

// manekin: produk awal, posisi lantai (x, z), tinggi alas; alas > 0.2 = alas utama besar
// satu manekin per motif; id = "<motif>-<warna>" (lihat lib/motifs.config.json)
export const FIGURE_IDS: readonly string[] = ["mazaya-original", "bassamah-sage", "chandani-peach", "tazzana-maroon", "daniyah-navy"];
export const FIGURES = [
  { id: "mazaya-original", x: 0, z: -0.6, base: 0.34 },
  { id: "bassamah-sage", x: -4.3, z: -2.6, base: 0.12 },
  { id: "chandani-peach", x: -4.3, z: 0.9, base: 0.12 },
  { id: "tazzana-maroon", x: 4.3, z: -2.6, base: 0.12 },
  { id: "daniyah-navy", x: 4.3, z: 0.9, base: 0.12 },
];
// manekin menghadap titik ini (dekat pintu masuk); penanda "+" berada setinggi dada
export const FIGURE_FACE_TOWARD = { x: 0.4, z: 5 };
export const FIGURE_PIN_HEIGHT = 1.32;

// tiga jendela lengkung runcing di tembok jendela: tengah x, lebar, tinggi kaki lengkung, puncak
export const ARCHES = [
  { x: 0, w: 2.7, spring: 2.7, apex: 4.4 },
  { x: -3.6, w: 1.9, spring: 2.3, apex: 3.6 },
  { x: 3.6, w: 1.9, spring: 2.3, apex: 3.6 },
];

// plafon turun dengan lampu tersembunyi di tengah ruang
export const CEILING_COVE = { width: 6.4, depth: 9, z: 0 };
// lampu gantung cincin emas di atas manekin utama
export const RING_CHANDELIER = { x: 0, drop: 1.25, z: -0.6 };
// meja bundar dekat pintu dan tumpukan mukena terlipat di atasnya (id produk dari bawah ke atas)
export const ROUND_TABLE = { x: -2.1, z: 4.6 };
export const TABLE_STACKS = [
  { x: -0.25, z: 0.1, rotY: 0.3, products: ["tazzana-broken-white", "chandani-champagne", "bassamah-sage", "mazaya-butter"] },
  { x: 0.28, z: -0.18, rotY: -0.4, products: ["daniyah-navy", "tazzana-maroon", "chandani-lilac"] },
];
// karpet area duduk dan karpet bundar di bawah meja
export const LOUNGE_RUG = { x: 3.45, z: 5.4, w: 3.6, d: 2.7 };
export const ROUND_RUG = { radius: 1.25 };
// rak gantung emas di kiri dengan mukena tergantung
export const HANGING_RAIL = { x: -4.85, z: 3.3, length: 1.7, products: ["tazzana-broken-white", "bassamah-dusty-pink", "chandani-mint", "mazaya-baby-blue", "daniyah-emerald", "tazzana-navy", "mazaya-burgundy"] };
// lemari dinding berlampu (kiri belakang pintu): rak setinggi levels, tumpukan kiri/kanan tiap rak
export const SHELF = {
  wallGap: 0.22,
  z: 6.2,
  width: 2.3,
  height: 2.5,
  levels: [0.55, 1.15, 1.75, 2.35],
  stacks: [
    ["tazzana-broken-white", "chandani-sky", "bassamah-dusty-blue"],
    ["daniyah-black", "tazzana-olive"],
    ["bassamah-mocha", "mazaya-terracotta", "chandani-peach"],
    ["daniyah-maroon", "mazaya-olive"],
    ["chandani-champagne", "daniyah-cream", "bassamah-navy"],
    ["mazaya-butter", "tazzana-black", "chandani-lilac"],
  ],
};
// cermin lengkung di kedua tembok samping, peta pantulnya dirender sekali oleh CubeCamera
export const MIRRORS = { z: -0.25, cubeCameraPosition: [0, 1.6, -0.3] as const, resolution: 256 };
// lampu dinding emas (z) di tembok samping dan lampu sorot tanam di plafon (x, jarak antar lampu)
export const SCONCE_Z = [-4.35, 3.85];
export const DOWNLIGHTS = { x: [-4.6, 4.6], spacing: 2.6 };
// lampu kristal tergantung di atas area duduk dan meja pajang
export const CRYSTAL_CHANDELIERS = [
  [3.45, 5.4],
  [-2.1, 4.6],
] as const;

// luar ruangan: rumput, jalan setapak, masjid, kabut
export const GARDEN = { lawnRadius: 220, pathWidth: 3, pathLength: 46, mosqueZ: -58 };
export const FOG = { color: "#d8e2ea", near: 30, far: 200 };
export const SKY_ROTATION_Y = -1.494;

// matahari (directional light) dan bayangannya
export const SUN_SHADOW = { mapSize: 2048, left: -8, right: 8, top: 10, bottom: -10, near: 1, far: 50, bias: -0.0004, normalBias: 0.03 };
// shadow map berhenti dihitung ulang bila jarak kuadrat matahari ke posisi tujuannya di bawah ini (m²)
export const SHADOW_SETTLE = 1e-8;
// jumlah frame shadow map dihitung ulang setelah isi butik berubah (selesai dimuat, ganti kain)
export const SHADOW_REFRESH_FRAMES = 3;
export const HEMI = { sky: "#fff8ee", ground: "#d8cbb8", intensity: 0.6 };
// lampu-lampu dalam ruang: warna, jarak jangkau, peluruhan
export const FIGURE_SPOTLIGHT = { color: "#ffe2b8", distance: 9, angle: 0.42, penumbra: 0.75, decay: 1.4 };
export const CHANDELIER_LIGHT = { color: "#ffd9a8", distance: 9, decay: 1.6, drop: 1.3 };
export const WARM_LAMPS: { color: string; distance: number; decay: number; pos: readonly [number, number, number] }[] = [
  ...CRYSTAL_CHANDELIERS.map(([x, z]) => ({ color: "#ffd6a0", distance: 7, decay: 1.6, pos: [x, ROOM.height - 1.0, z] as const })),
  { color: "#ffd9ae", distance: 4, decay: 1.8, pos: [ROOM.halfWidth - 0.35, 2.5, -4.35] as const },
  { color: "#ffd9ae", distance: 4, decay: 1.8, pos: [ROOM.halfWidth - 0.35, 2.5, 3.85] as const },
  { color: "#ffd9ae", distance: 4, decay: 1.8, pos: [-ROOM.halfWidth + 0.35, 2.5, -4.35] as const },
];
// lampu taman di depan masjid (menyala saat malam)
export const PORCH_LIGHT = { color: "#ffd29a", distance: 30, decay: 1.2, pos: [0, 3, -48] as const };
// pengali intensitas lampu terhadap nilai "lamps"/"night" suasana
export const LAMP_STRENGTH = { spot: 14, chandelier: 6, warm: 3, porch: 60 };

// suasana pagi/senja/malam: matahari, environment, lampu, exposure, kabut, tingkat malam
export type AtmosphereLook = {
  sun: { color: string; intensity: number; pos: [number, number, number] };
  env: number;
  lamps: number;
  exposure: number;
  fog: string;
  night: number;
};
export const ATMOSPHERE_LOOKS: Record<Atmosphere, AtmosphereLook> = {
  pagi: { sun: { color: "#fff0d8", intensity: 3.4, pos: [-4, 9, -18] }, env: 0.85, lamps: 0.5, exposure: 1.0, fog: "#d8e2ea", night: 0 },
  senja: { sun: { color: "#ff9d5c", intensity: 2.6, pos: [-9, 3.4, -18] }, env: 0.5, lamps: 1.5, exposure: 0.98, fog: "#e7b49a", night: 0.35 },
  malam: { sun: { color: "#8ea6ff", intensity: 0.35, pos: [5, 10, -18] }, env: 0.2, lamps: 2.6, exposure: 1.05, fog: "#1a2032", night: 1 },
};
// kecepatan peralihan suasana dan jeda sebelum cermin dirender ulang (ms)
export const ATMOSPHERE_EASE = 2.5;
// seberapa kuat probe cahaya ruangan dipakai sebagai cahaya sekitar (cahaya langsung sudah ada di dalamnya)
export const PROBE_GAIN = 0.8;
export const MIRROR_REFRESH_DELAY = 2200;

// perabot Poly Haven: model, posisi lantai (x, z), rotasi Y, skala, tinggi alas y
export const FURNITURE: { model: string; x: number; z: number; rotY?: number; scale?: number; y?: number }[] = [
  { model: "potted_plant_02", x: -5.1, z: ROOM.windowZ + 0.8, rotY: 0.4, scale: 1.7 },
  { model: "potted_plant_02", x: 5.1, z: ROOM.windowZ + 0.8, rotY: 2.1, scale: 1.7 },
  { model: "potted_plant_02", x: 5.0, z: 8.3, rotY: 1, scale: 1.5 },
  { model: "antique_ceramic_vase_01", x: -2.1 + 0.05, z: 4.6 + 0.3, rotY: 0, scale: 0.75, y: 0.785 },
  { model: "potted_plant_04", x: -2.1 + 0.32, z: 4.6 + 0.28, rotY: 0, scale: 1.2, y: 0.785 },
  // ruang duduk: sofa, kursi berlengan, meja kopi marmer
  { model: "Sofa_01", x: ROOM.halfWidth - 0.5, z: 5.4, rotY: -Math.PI / 2, scale: 1.3 },
  { model: "ArmChair_01", x: 3.5, z: 3.95, rotY: 0, scale: 1.05 },
  { model: "ArmChair_01", x: 3.0, z: 6.95, rotY: Math.atan2(3.45 - 3.0, 5.4 - 6.95), scale: 1.05 },
  { model: "coffee_table_round_01", x: 3.5, z: 5.4, rotY: 0, scale: 0.95 },
  { model: "book_encyclopedia_set_01", x: 3.35, z: 5.25, rotY: 0.4, scale: 0.6, y: 0.465 },
  { model: "brass_vase_03", x: 3.75, z: 5.6, rotY: 0, scale: 1.6, y: 0.465 },
  { model: "side_table_tall_01", x: ROOM.halfWidth - 0.4, z: 3.95, rotY: 0, scale: 1 },
  { model: "potted_plant_04", x: ROOM.halfWidth - 0.4, z: 3.95, rotY: 0, scale: 1.3, y: 0.76 },
  { model: "wicker_basket_02", x: -4.85, z: 4.45, rotY: 0.3, scale: 1.1 },
  { model: "ceramic_vase_01", x: -5.3, z: 8.6, rotY: 0, scale: 1.8 },
  // konsol di kedua sisi jendela dengan jam, buku, vas, bingkai
  { model: "ClassicConsole_01", x: -ROOM.halfWidth + 0.32, z: -5.2, rotY: Math.PI / 2, scale: 1 },
  { model: "ClassicConsole_01", x: ROOM.halfWidth - 0.32, z: -5.2, rotY: -Math.PI / 2, scale: 1 },
  { model: "mantel_clock_01", x: -ROOM.halfWidth + 0.3, z: -5.2, rotY: Math.PI / 2, scale: 1.3, y: 0.95 },
  { model: "book_encyclopedia_set_01", x: ROOM.halfWidth - 0.3, z: -5.55, rotY: -Math.PI / 2, scale: 0.55, y: 0.95 },
  { model: "antique_ceramic_vase_01", x: ROOM.halfWidth - 0.3, z: -4.75, rotY: 0, scale: 0.8, y: 0.95 },
  { model: "brass_vase_03", x: -ROOM.halfWidth + 0.3, z: -5.7, rotY: 0, scale: 1.6, y: 0.95 },
  { model: "Lantern_01", x: -ROOM.halfWidth + 0.3, z: -4.7, rotY: 0, scale: 1.3, y: 0.95 },
  { model: "fancy_picture_frame_01", x: -ROOM.halfWidth + 0.03, z: -5.2, rotY: Math.PI / 2, scale: 2.2, y: 1.55 },
  { model: "fancy_picture_frame_01", x: ROOM.halfWidth - 0.03, z: -5.2, rotY: -Math.PI / 2, scale: 2.2, y: 1.55 },
];
// lentera di dekat jendela (dimuat setelah lampu kristal)
export const WINDOW_LANTERNS = [
  { model: "Lantern_01", x: -1.1, z: ROOM.windowZ + 0.6, rotY: 0, scale: 1.6, y: 0 },
  { model: "Lantern_01", x: 1.1, z: ROOM.windowZ + 0.6, rotY: 0.6, scale: 1.6, y: 0 },
];
export const CRYSTAL_MODEL = { model: "Chandelier_03", scale: 1.15, hangHeight: 1.04 };
// pagar semak di luar jendela dan di kaki masjid
export const HEDGE = { model: "shrub_04", count: 60, seed: 21 };

// lingkaran penghalang (x, z, jari-jari) yang tidak bisa ditembus saat berjalan
export const OBSTACLES = [
  ...FIGURES.map((f) => ({ x: f.x, z: f.z, r: f.base > 0.2 ? 1.45 : 0.95 })),
  { x: -2.1, z: 4.6, r: 1.1 },
  { x: 3.6, z: 5.4, r: 2.0 },
  { x: -4.85, z: 2.8, r: 0.75 },
  { x: -4.85, z: 3.8, r: 0.75 },
  { x: -5.5, z: 6.2, r: 1.25 },
  { x: -5.6, z: -5.2, r: 0.95 },
  { x: 5.6, z: -5.2, r: 0.95 },
  { x: 0, z: ROOM.windowZ + 1.1, r: 1.1 },
];

// kamera berjalan: kepekaan drag, batas menunduk/mendongak, kecepatan jalan/putar, lama pindah stasiun, jarak ke tembok
export const WALKER = {
  lookSpeedX: 0.0042,
  lookSpeedY: 0.0036,
  minPitch: -0.9,
  maxPitch: 0.75,
  walkSpeed: 2.2,
  turnSpeed: 1.4,
  travelSeconds: 1.7,
  sideWallGap: 0.6,
  windowWallGap: 0.8,
  entranceWallGap: 0.6,
};

// TAMPAK LUAR BUTIK: kamera, langit, pintu, etalase (lib/exterior.ts)

export const EXTERIOR_DOOR = { width: 1.9, height: 3.3 };
// lama animasi masuk (detik): pintu terbuka lalu kamera berjalan menembusnya
export const EXTERIOR_ENTER_SECONDS = 2.6;

export const EXTERIOR_VIEW = { fov: 42, halfWidth: 7.6, minDistance: 14.5, maxDistance: 27, eye: 1.9, lookY: 2.9 };
export const EXTERIOR_SKY = { url: "/textures/garden_1k.hdr", rotation: -1.494, intensity: 0.75, blur: 0.02 };
export const EXTERIOR_DISPLAY = [
  // etalase di balik kaca: gambar mukena (berlatar transparan), x tengah
  { still: "bassamah-sage", x: -5.0 },
  { still: "mazaya-original", x: -3.2 },
  { still: "tazzana-maroon", x: 3.3 },
  { still: "daniyah-navy", x: 5.0 },
];

// MASJID di ujung taman: warna bahan, nyala malam, profil kubah (lib/mosque.ts)

// warna bahan: [warna, roughness, metalness, cahaya siang]
export const MOSQUE_MATERIALS = {
  wall: ["#f4ecdc", 0.8, 0, 0.1],
  shade: ["#e2d3b8", 0.85, 0, 0.08],
  dome: ["#4f9a8c", 0.32, 0.25, 0.08],
  gold: ["#d9ac55", 0.28, 0.85, 0.15],
  dark: ["#5b4838", 0.9, 0, 0],
} as const;

// malam hari: warna pintu/jendela menyala dan tambahan cahaya tiap bahan saat night = 1
export const MOSQUE_NIGHT = { windowColor: "#ffc777", windowGlow: 1.6, wall: 0.25, gold: 0.6, dome: 0.35 };

// profil kubah bawang, jari-jari 1
export const MOSQUE_DOME_PROFILE = [
  [0.94, 0],
  [1.04, 0.18],
  [1.07, 0.36],
  [1.0, 0.6],
  [0.84, 0.84],
  [0.6, 1.04],
  [0.34, 1.19],
  [0.14, 1.31],
  [0.05, 1.42],
  [0, 1.5],
] as const;

// POST-PROCESSING butik: MSAA, AO, bloom, vinyet, grain, penurun kualitas otomatis (lib/post.ts)

export const POST = {
  msaaSamples: 4,
  // resolutionScale: AO dihitung di ukuran layar × nilai ini (0.5 = setengah), jauh lebih ringan
  ao: { radius: 0.55, thickness: 1.4, distanceExponent: 1.2, distanceFallOff: 1, scale: 1.25, samples: 8, intensity: 0.85, resolutionScale: 0.5 },
  bloom: { strength: 0.12, radius: 0.45, threshold: 1.05 },
  grade: { vignette: 0.2, grain: 0.014 },
  // rata-rata waktu per frame (ms) di atas batas ini selama WINDOW frame berturut-turut: turunkan kualitas
  slowMs: 26,
  window: 90,
};

// HALAMAN PRODUK (penampil 3D): kamera, orbit, lampu, bayangan (components/MukenaScene.tsx)

// kamera: fov layar lebar / layar tegak (seluruh model tetap masuk), batas dekat-jauh, posisi awal
export const PRODUCT_CAMERA = { fov: 32, portraitFov: 38, portraitBelowAspect: 0.9, near: 0.1, far: 100, position: [0.4, 1.25, 4.0] as const };
// orbit: titik putar di tengah tubuh model, jarak terdekat, kamera tidak menembus lantai
export const PRODUCT_CONTROLS = { target: [0, 0.92, 0] as const, minDistance: 1.2, maxPolarAngle: Math.PI / 2 - 0.05 };
// warna latar awal sebelum set dipasang
export const PRODUCT_INITIAL_BACKGROUND = 0x6f6d69;
export const PRODUCT_MAX_PIXEL_RATIO = 2;
// posisi lampu (warna dan intensitas tiap set ada di lib/stage.ts)
export const PRODUCT_KEY_LIGHT_POSITION = [-2.8, 3.6, 3.6] as const;
export const PRODUCT_FILL_LIGHT_POSITION = [3.2, 1.8, 3] as const;
export const PRODUCT_RIM_LIGHT_POSITION = [2.4, 3.4, -3.2] as const;
// bayangan lampu key: resolusi peta, batas kamera bayangan, bias
export const PRODUCT_KEY_SHADOW = { mapSize: 2048, left: -3, right: 3, top: 3.5, bottom: -1.5, near: 1, far: 14, bias: -0.0004, normalBias: 0.02 };
// lampu sorot hangat ke dinding (dipakai set coklat): warna, sudut, penumbra, decay, posisi, arah
export const PRODUCT_POOL_LIGHT = { color: 0xffd9ae, angle: 0.55, penumbra: 1, decay: 1.6, position: [-3.4, 2.6, 3.4] as const, target: [-0.6, 1.4, -2.7] as const };

// PANGGUNG PHOTOSHOOT halaman produk: latar, softbox, kilap kain, pilihan set, cahaya tiap set (lib/stage.ts)

// latar cyclorama set krem/coklat (meter): lebar, tepi depan, tembok belakang, jari-jari lengkung, tinggi tembok
export const CYCLORAMA = { width: 18, zFront: 9, zBack: -2.9, radius: 1.9, wallHeight: 9 };
export const CYCLORAMA_LOOK = {
  krem: { color: 0xe6dfd4, roughness: 0.92 },
  coklat: { color: 0x7b5236, roughness: 0.85 },
};

// ruang butik tertutup 4 tembok, model di tengah
export const BUTIK_ROOM = {
  halfSize: 4.8,
  wallHeight: 4.4,
  floorTextureRepeat: [4, 4],
  wallTextureRepeat: [4, 1.8],
  logoTexture: "/brand/nayyara-logo.png",
};

// panel cahaya di dalam environment softbox: ukuran, posisi, intensitas, warna
export const SOFTBOX_PANELS: { w: number; h: number; pos: [number, number, number]; intensity: number; color?: number }[] = [
  { w: 4.5, h: 5, pos: [-5.5, 3.2, 4.5], intensity: 3.2, color: 0xfff3e6 }, // softbox besar (key), kiri-depan
  { w: 1.1, h: 5, pos: [6, 3, 2.5], intensity: 2.2, color: 0xeaf0ff }, // strip kanan (fill)
  { w: 4, h: 4, pos: [0, 7, 1], intensity: 1.8 }, // softbox atas
  { w: 1.2, h: 5, pos: [3.5, 3.5, -6], intensity: 3, color: 0xfff6ee }, // strip rim belakang-kanan
  { w: 6, h: 3, pos: [0, 0.2, 5], intensity: 0.6, color: 0xe9dccb }, // pantulan lantai hangat
];

// kilap kain: satin (roughness < satinBelow) vs katun
export const FABRIC_FINISH = {
  satinBelow: 0.5,
  satin: { minRoughness: 0.42, sheen: 0.3, sheenRoughness: 0.4, sheenTint: 0.7, clearcoat: 0.06, specular: 0.55 },
  cotton: { sheen: 0.2, sheenRoughness: 0.8, sheenTint: 0.55, clearcoat: 0, specular: 0.4 },
  clearcoatRoughness: 0.5,
};

export type SetId = "krem" | "coklat" | "butik";

// pilihan set di tombol halaman produk
export const SETS: { id: SetId; label: string; swatch: string }[] = [
  { id: "krem", label: "Studio krem", swatch: "linear-gradient(#f1ece4, #cfc4b4)" },
  { id: "coklat", label: "Cokelat hangat", swatch: "linear-gradient(#b07a50, #3b2416)" },
  { id: "butik", label: "Ruang butik", swatch: "linear-gradient(90deg, #86898a 50%, #7a4f31 50%)" },
];

export type SetLook = {
  background: number; // warna di luar set
  exposure: number;
  envIntensity: number;
  key: { color: number; intensity: number };
  fill: { color: number; intensity: number };
  rim: { color: number; intensity: number };
  hemi: { sky: number; ground: number; intensity: number };
  pool?: { color: number; intensity: number }; // kolam cahaya di dinding (spot)
  vignette: number; // 0..1, dipakai overlay CSS
  maxDistance: number; // jarak kamera terjauh (ruang tertutup: kamera harus tetap di dalam tembok)
};

// warna latar, exposure, dan warna/intensitas lampu tiap set
export const STUDIO_SET_LOOKS: Record<SetId, SetLook> = {
  krem: {
    background: 0xdcd3c6, exposure: 0.95, envIntensity: 0.5,
    key: { color: 0xfff0e0, intensity: 1.9 }, fill: { color: 0xe4ecff, intensity: 0.4 }, rim: { color: 0xffffff, intensity: 1.0 },
    hemi: { sky: 0xfaf3ea, ground: 0xc9bcab, intensity: 0.35 }, vignette: 0.22, maxDistance: 8,
  },
  coklat: {
    background: 0x24150c, exposure: 1.0, envIntensity: 0.35,
    key: { color: 0xffe2c4, intensity: 1.8 }, fill: { color: 0xffd7b5, intensity: 0.3 }, rim: { color: 0xffe8d2, intensity: 1.5 },
    hemi: { sky: 0xf0d2b2, ground: 0x4a2c18, intensity: 0.25 }, pool: { color: 0xffd9ae, intensity: 70 }, vignette: 0.45, maxDistance: 8,
  },
  butik: {
    background: 0x6f6d69, exposure: 0.95, envIntensity: 0.38,
    key: { color: 0xffedd8, intensity: 1.8 }, fill: { color: 0xeaf0ff, intensity: 0.35 }, rim: { color: 0xfff4e6, intensity: 1.0 },
    hemi: { sky: 0xe8e2d8, ground: 0x6d4a30, intensity: 0.3 }, vignette: 0.3, maxDistance: 4.3,
  },
};

// PERABOT PANGGUNG PHOTOSHOOT: tata letak buatan kode dan model Poly Haven (lib/props.ts)

// tata letak perabot buatan kode di set "butik" (ruang tertutup); wallGap = jarak dari tembok
export const BUTIK_LAYOUT = {
  flowers: [
    { x: 3.95, y: 2.55, radius: 0.62, color: 0xf1cabf, seed: 1 },
    { x: 3.3, y: 1.55, radius: 0.42, color: 0xe9b9b0, seed: 2 },
    { x: 4.5, y: 1.7, radius: 0.36, color: 0xf4d5c9, seed: 3 },
  ],
  flowerWallGap: 0.08,
  archMirror: { x: -3.1, wallGap: 0.22, tiltX: -0.1 },
  displayTable: { wallGap: 0.55, z: -2.2, rotY: Math.PI / 2 },
  bench: { wallGap: 0.5, z: 2.3, rotY: -Math.PI / 2 },
  prayerRug: { x: -1.7, z: 1.0, rotZ: 0.35 },
};

// tata letak perabot buatan kode di set studio (krem / coklat)
export const STUDIO_LAYOUT = {
  bench: { x: -2.9, z: -0.9, rotY: Math.PI / 2 },
  prayerRug: { x: -1.5, z: 1.3, rotZ: 0.3 },
};

// peralatan foto: backdrop di belakang model, softbox searah lampu key (kiri-depan), kamera di kanan-depan
export const PHOTO_GEAR = {
  backdrop: { x: 0, z: 0 },
  softbox: { x: -1.85, z: 2.35 },
  camera: { x: 1.5, z: 2.6 },
};

// model Poly Haven (lib/envAssets.ts); posisi ditulis untuk ruang setengah sisi 4.8 m; on = ditaruh di atas perabot itu
export type RealProp = { model: string; x: number; z: number; rotY?: number; y?: number; scale?: number; on?: string };
export const REAL_PROPS_REFERENCE_HALF_SIZE = 4.8;

export const REAL_PROPS_BUTIK: RealProp[] = [
  { model: "potted_plant_02", x: 4.05, z: -4.1, scale: 1.6 },
  { model: "potted_plant_02", x: -4.1, z: 3.8, rotY: 1.3, scale: 1.4 },
  { model: "side_table_01", x: 4.3, z: 0.9, rotY: -Math.PI / 2 },
  { model: "antique_ceramic_vase_01", x: 4.3, z: 0.75, on: "side_table_01", scale: 0.8 },
  { model: "brass_vase_03", x: 4.3, z: 1.12, on: "side_table_01", scale: 1.1 },
  { model: "ornate_mirror_01", x: 4.77, z: -1.3, y: 1.0, rotY: -Math.PI / 2, scale: 1.5 },
  { model: "wooden_display_shelves_01", x: -4.55, z: 1.0 },
  { model: "fancy_picture_frame_01", x: -4.78, z: 1.0, y: 2.15, rotY: Math.PI / 2, scale: 1.3 },
  { model: "antique_ceramic_vase_01", x: -4.35, z: 2.25, scale: 1.7 },
  { model: "ceramic_vase_01", x: -4.4, z: -0.15, scale: 1.6 },
  { model: "Ottoman_01", x: -2.7, z: 2.2, rotY: 0.5 },
  { model: "Lantern_01", x: -3.6, z: -1.2, scale: 1.8 },
  { model: "Lantern_01", x: -3.7, z: -3.3, rotY: 0.7, scale: 1.5 },
  { model: "potted_plant_04", x: 2.2, z: -4.4, scale: 1.4 },
];

export const REAL_PROPS_STUDIO: RealProp[] = [
  { model: "potted_plant_02", x: 2.9, z: -1.7, scale: 1.6 },
  { model: "side_table_01", x: 2.5, z: 0.4, rotY: -0.5 },
  { model: "antique_ceramic_vase_01", x: 2.45, z: 0.3, on: "side_table_01", scale: 0.75 },
  { model: "potted_plant_04", x: 2.62, z: 0.6, on: "side_table_01" },
  { model: "ceramic_vase_01", x: -2.7, z: -2.1, scale: 1.7 },
  { model: "Ottoman_01", x: -2.2, z: 1.9, rotY: 0.6 },
  { model: "Lantern_01", x: 1.9, z: 1.7, scale: 1.6 },
];

// MANEKIN & MUKENA: path model, bahan kulit, warna jahitan, lampu studio putar 360 dan foto katalog (lib/mukena.ts)

export const modelPath = (name: string) => `/models/${name}.glb`;

// bahan kulit manekin dan kilap jahitan
export const MANNEQUIN_SKIN = { roughness: 0.55, sheen: 0.25, sheenRoughness: 0.7, sheenColor: 0xffd6c2 };
export const TRIM_SHEEN = { sheen: 0.3, sheenRoughness: 0.8 };
// bahan polos yang ikut berganti warna: diambil dari warna dasar kain atau warna aksen, dikali pengali kecerahan.
// Lis depan dan pita gantung memakai warna dasar supaya terbaca sebagai kain yang sama, bukan tempelan.
export const TRIM_TINTS: Record<string, { from: "ground" | "accent"; k: number }> = {
  mat_lis: { from: "ground", k: 0.86 },
  mat_krem: { from: "ground", k: 0.96 },
  mat_jahit: { from: "accent", k: 0.72 },
  mat_tali: { from: "accent", k: 0.86 },
  mat_gerigi: { from: "accent", k: 0.78 },
  mat_lapisan: { from: "accent", k: 0.6 },
};

// lampu studio tiga titik untuk TurnViewer dan gambar katalog
export const STUDIO_LIGHTS = {
  environmentIntensity: 0.5,
  key: { color: 0xfff0e0, intensity: 1.9, position: [-2.8, 3.6, 3.6] as const },
  keyShadow: { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16, bias: -0.0004, normalBias: 0.02 },
  fill: { color: 0xe4ecff, intensity: 0.45, position: [3.2, 1.8, 3] as const },
  rim: { color: 0xffffff, intensity: 1.2, position: [2.4, 3.4, -3.2] as const },
  hemi: { sky: 0xfaf3ea, ground: 0xc9bcab, intensity: 0.35 },
  floor: { radius: 5, shadowOpacity: 0.18 },
};

// PUTAR 360 di dialog produk (components/TurnViewer.tsx)

// kamera: fov, tinggi kamera, titik pandang, tinggi & lebar area yang harus muat di layar (meter)
export const TURN_CAMERA = { fov: 26, near: 0.1, far: 50, height: 1.0, lookAtY: 0.9, frameHeight: 1.95, frameWidth: 1.3 };
// putaran model: sudut awal, kepekaan drag, putaran otomatis per frame, kehalusan (0..1)
export const TURN = { start: -0.4, dragSpeed: 0.009, idleSpeed: 0.003, smoothing: 0.12 };
// resolusi peta bayangan studio
export const TURN_SHADOW_MAP_SIZE = 1024;
export const TURN_MAX_PIXEL_RATIO = 2;

// FOTO KATALOG /render (components/StillStudio.tsx)

// sudut foto katalog: ukuran gambar, posisi kamera, titik pandang, putaran model, ground = latar warna halaman
export type StillView = "penuh" | "samping" | "wajah" | "renda" | "kain" | "belakang";
export const STILL_VIEWS: Record<StillView, { w: number; h: number; pos: [number, number, number]; look: [number, number, number]; turn: number; ground: boolean }> = {
  penuh: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: -0.28, ground: false },
  samping: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: 1.15, ground: false },
  wajah: { w: 1200, h: 1200, pos: [0, 1.6, 1.28], look: [0, 1.49, 0], turn: 0.42, ground: true },
  renda: { w: 1200, h: 1200, pos: [0.05, 0.78, 1.42], look: [0.02, 0.6, 0], turn: -0.22, ground: true },
  kain: { w: 1200, h: 1200, pos: [0, 1.14, 1.05], look: [0, 1.08, 0], turn: 0.55, ground: true },
  belakang: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: Math.PI - 0.35, ground: false },
};
// kamera foto, warna permukaan halaman untuk potongan dekat, resolusi bayangan, kualitas WebP
export const STILL_CAMERA = { fov: 26, near: 0.05, far: 50 };
export const STILL_PAGE_BACKGROUND = 0xebe2d6;
export const STILL_SHADOW_MAP_SIZE = 2048;
export const STILL_WEBP_QUALITY = 0.92;

// ASET model Poly Haven (lib/envAssets.ts)

// folder aset Poly Haven (CC0) yang sudah diringankan oleh scripts/prep_polyhaven.py
export const ENV_MODEL_DIR = "/models/env";
