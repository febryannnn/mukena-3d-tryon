import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { envModel, envParts } from "./envAssets";
import { archPath, buildMosque } from "./mosque";
import { loadMukena, type Mukena } from "./mukena";
import { PRODUCTS } from "./products";

// Butik virtual Nayyara (Home). Ruang marmer krem 12 x 17 m dengan tiga jendela lengkung runcing di tembok
// belakang yang menghadap taman dan masjid. Lima manekin memakai mukena berbeda; kamera berpindah antar-"stasiun"
// dan bisa digerakkan bebas (seret untuk melihat, W A S D untuk berjalan). Suasana: pagi, senja, malam.
// Satuan meter. Pintu masuk di +z, jendela di -z.

export type Atmosphere = "pagi" | "senja" | "malam";
export type View = { pos: [number, number, number]; look: [number, number, number] };

export const STATIONS = [
  { id: "salon", label: "The Salon", kicker: "01 — The Salon", title: "Every piece tells a story.", body: "Tap a marker to take a closer look.", view: { pos: [0.2, 1.65, 9.0], look: [0, 1.3, -1.5] } },
  { id: "renda", label: "Lace & Print", kicker: "02 — Lace & Print", title: "Made to be seen up close.", body: "Tulle lace and a scattered ribbon print.", view: { pos: [-1.1, 1.55, 3.1], look: [-4.4, 1.2, -1.2] } },
  { id: "polos", label: "Solids", kicker: "03 — Solids", title: "Quiet colour, every day.", body: "Maroon and navy, finished with ivory lace.", view: { pos: [1.1, 1.55, 3.1], look: [4.4, 1.2, -1.2] } },
  { id: "duduk", label: "The Lounge", kicker: "04 — The Lounge", title: "Take a seat. Take your time.", body: "Settle in beneath the crystal chandelier.", view: { pos: [-0.6, 1.7, 2.0], look: [4.6, 1.85, 6.6] } },
  { id: "taman", label: "The Garden", kicker: "05 — The Garden", title: "A window onto the mosque.", body: "See it by day, at sunset or after dark.", view: { pos: [0, 1.6, -4.4], look: [0, 3.2, -40] } },
] as const satisfies readonly { id: string; label: string; kicker: string; title: string; body: string; view: View }[];
export type StationId = (typeof STATIONS)[number]["id"];

// manekin: produk, posisi lantai, tinggi alas
export const FIGURE_IDS: readonly string[] = ["batik-sogan", "renda-sage", "pita-abu", "maroon", "navy"];

const FIGURES = [
  { id: "batik-sogan", x: 0, z: -0.6, base: 0.34 },
  { id: "renda-sage", x: -4.3, z: -2.6, base: 0.12 },
  { id: "pita-abu", x: -4.3, z: 0.9, base: 0.12 },
  { id: "maroon", x: 4.3, z: -2.6, base: 0.12 },
  { id: "navy", x: 4.3, z: 0.9, base: 0.12 },
];

const W = 6; // setengah lebar ruang
const Z0 = -8; // tembok jendela
const Z1 = 9.5; // tembok pintu masuk
const H = 5.2; // tinggi plafon

type Look = {
  sun: { color: string; intensity: number; pos: [number, number, number] };
  env: number;
  lamps: number;
  exposure: number;
  fog: string;
  night: number;
};
const LOOKS: Record<Atmosphere, Look> = {
  pagi: { sun: { color: "#fff0d8", intensity: 3.4, pos: [-4, 9, -18] }, env: 0.85, lamps: 0.5, exposure: 1.0, fog: "#d8e2ea", night: 0 },
  senja: { sun: { color: "#ff9d5c", intensity: 2.6, pos: [-9, 3.4, -18] }, env: 0.5, lamps: 1.5, exposure: 0.98, fog: "#e7b49a", night: 0.35 },
  malam: { sun: { color: "#8ea6ff", intensity: 0.35, pos: [5, 10, -18] }, env: 0.2, lamps: 2.6, exposure: 1.05, fog: "#1a2032", night: 1 },
};

/** Suasana menurut jam setempat (untuk pilihan "Auto"). */
export function atmosphereNow(d = new Date()): Atmosphere {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 15.5) return "pagi";
  if (h >= 15.5 && h < 18.6) return "senja";
  return "malam";
}

// ---------- tekstur buatan kode ----------
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function lawn() {
  const r = seeded(9);
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = "#6f8f45";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i++) {
      g.fillStyle = ["#62823c", "#7a9a4c", "#86a457", "#5b7737"][Math.floor(r() * 4)];
      g.globalAlpha = 0.5;
      g.fillRect(r() * 512, r() * 512, 1.5, 3 + r() * 4);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  return t;
}

// langit senja dan malam (equirect), dipakai sebagai latar di balik jendela
function skyTexture(kind: "senja" | "malam") {
  const r = seeded(kind === "senja" ? 4 : 8);
  const t = canvasTex(2048, 1024, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 1024);
    if (kind === "senja") {
      grad.addColorStop(0, "#3c4a7a");
      grad.addColorStop(0.3, "#8c6d9a");
      grad.addColorStop(0.43, "#f0a37a");
      grad.addColorStop(0.5, "#ffd6a0");
      grad.addColorStop(0.52, "#a98a6a");
      grad.addColorStop(1, "#3d3a2a");
    } else {
      grad.addColorStop(0, "#05070f");
      grad.addColorStop(0.42, "#141c36");
      grad.addColorStop(0.5, "#2a3456");
      grad.addColorStop(0.52, "#111522");
      grad.addColorStop(1, "#07080c");
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, 2048, 1024);
    if (kind === "malam") {
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.8})`;
        const s = r() < 0.93 ? 1 : 2;
        g.fillRect(r() * 2048, r() * 470, s, s);
      }
      // bulan sabit
      g.fillStyle = "#fff6dc";
      g.beginPath();
      g.arc(1180, 250, 26, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0b0f1e";
      g.beginPath();
      g.arc(1192, 242, 23, 0, Math.PI * 2);
      g.fill();
    } else {
      // awan tipis keemasan
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(255,${180 + r() * 50},${140 + r() * 40},0.12)`;
        g.beginPath();
        g.ellipse(r() * 2048, 300 + r() * 170, 80 + r() * 220, 6 + r() * 14, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// kain menggantung (tirai, mukena di rak): lembar berlipit; lebar(v) mengatur siluet, v = 0 bawah, 1 atas
function drape(width: (v: number) => number, height: number, folds: number, amp: number, phase = 0) {
  const nu = 64;
  const nv = 28;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const top = width(1);
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const w = width(v);
    const a = amp * Math.min(1.2, w / top + 0.25);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      pos.push((u - 0.5) * w, v * height, Math.sin(u * folds * Math.PI * 2 + phase) * a + Math.sin(u * folds * 4.7 + phase * 2) * a * 0.25);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// karpet krem dengan bingkai dan medali bermotif emas pucat
function rugTexture(round = false) {
  const r = seeded(17);
  const t = canvasTex(1024, 768, (g) => {
    g.fillStyle = "#e6dccb";
    g.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 30000; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(120,95,70,0.05)";
      g.fillRect(r() * 1024, r() * 768, 1, 2 + r() * 3);
    }
    const band = (inset: number, w: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      if (!round) return g.strokeRect(inset, inset, 1024 - inset * 2, 768 - inset * 2);
      g.beginPath();
      g.ellipse(512, 384, 512 - inset, 384 - inset, 0, 0, Math.PI * 2);
      g.stroke();
    };
    band(26, 10, "#b89a6e");
    band(48, 3, "#c9b08a");
    band(70, 22, "#d8c6a6");
    band(92, 2, "#b89a6e");
    g.save();
    g.translate(512, 384);
    g.strokeStyle = "#bfa47a";
    for (let k = 0; k < 3; k++) {
      g.lineWidth = 3 - k;
      g.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.02) {
        const rr = 150 + k * 40 + Math.cos(a * 8) * (18 - k * 4);
        g.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr);
      }
      g.stroke();
    }
    g.fillStyle = "rgba(184,154,110,0.35)";
    for (let a = 0; a < 16; a++) {
      g.rotate(Math.PI / 8);
      g.beginPath();
      g.ellipse(70, 0, 46, 12, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  });
  return t;
}

// ---------- ruang ----------
export type BoutiqueEvents = {
  onProgress: (ratio: number) => void;
  onReady: () => void;
  onError: (err: unknown) => void;
};

export function createBoutique(renderer: THREE.WebGLRenderer, events: BoutiqueEvents) {
  const scene = new THREE.Scene();
  const owned: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(x: T) => (owned.push(x), x);
  let disposed = false;

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = own(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
  scene.environment = roomEnv;

  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = scene) => {
    own(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const std = (o: THREE.MeshPhysicalMaterialParameters) => own(new THREE.MeshPhysicalMaterial(o));

  // tekstur PBR Poly Haven: marmer lantai, plester tembok, beludru tirai
  const texLoader = new THREE.TextureLoader();
  const files = new Map<string, Promise<THREE.Texture>>();
  const pbr = (name: string, res: string, rx: number, ry: number, maps: ("diff" | "nor_gl" | "rough")[] = ["diff", "nor_gl", "rough"]) => {
    const load = (m: string) => {
      // satu berkas bisa dipakai beberapa bahan dengan pengulangan berbeda: dekode sekali, bagi Source-nya
      const url = `/textures/interior/${name}_${m}_${res}.webp`;
      const t = own(new THREE.Texture());
      void (files.get(url) ?? files.set(url, texLoader.loadAsync(url)).get(url)!).then((b) => {
        t.source = b.source;
        t.needsUpdate = true;
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 8;
      if (m === "diff") t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const out: Partial<Record<"map" | "normalMap" | "roughnessMap", THREE.Texture>> = {};
    if (maps.includes("diff")) out.map = load("diff");
    if (maps.includes("nor_gl")) out.normalMap = load("nor_gl");
    if (maps.includes("rough")) out.roughnessMap = load("rough");
    return out;
  };
  const floorMat = std({ ...pbr("marble_01", "2k", 4, 5.8), color: "#fffaf3", roughness: 0.75, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.45, clearcoatRoughness: 0.12 });
  const plaster = (rx: number, ry: number) => std({ ...pbr("white_plaster_02", "1k", rx, ry, ["nor_gl", "rough"]), color: "#f3eee6", roughness: 1, normalScale: new THREE.Vector2(0.45, 0.45) });
  const wallMat = plaster(6, 2.6);
  const sideMat = plaster(8.75, 2.6);
  const backMat = plaster(0.5, 0.5); // ExtrudeGeometry memakai UV dalam meter
  const ceilMat = plaster(6, 8.75);
  const velvet = std({ ...pbr("velour_velvet", "1k", 2, 6, ["nor_gl", "rough"]), color: "#e8dbc7", roughness: 1, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color("#fff6e8"), side: THREE.DoubleSide });
  const trimMat = std({ color: "#efe8dd", roughness: 0.7 });
  const gold = std({ color: "#c9a46a", metalness: 1, roughness: 0.28 });
  const stone = std({ color: "#f6f2ea", roughness: 0.32, clearcoat: 0.4 });
  const glow = own(new THREE.MeshBasicMaterial({ color: "#fff2d6" }));
  const crystal = std({ color: "#fffaf0", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.45, envMapIntensity: 2.5, emissive: "#ffe6bf", emissiveIntensity: 0.25, depthWrite: false });

  // lantai dan plafon
  mesh(new THREE.PlaneGeometry(2 * W, Z1 - Z0), floorMat, 0, 0, (Z0 + Z1) / 2).rotation.x = -Math.PI / 2;
  const ceil = mesh(new THREE.PlaneGeometry(2 * W, Z1 - Z0), ceilMat, 0, H, (Z0 + Z1) / 2);
  ceil.rotation.x = Math.PI / 2;
  ceil.castShadow = false;
  // plafon turun dengan lampu tersembunyi (garis terang di tepinya)
  const coveW = 6.4;
  const coveD = 9;
  const coveZ = 0;
  mesh(new THREE.BoxGeometry(coveW + 0.6, 0.06, 0.3), wallMat, 0, H - 0.25, coveZ - coveD / 2);
  mesh(new THREE.BoxGeometry(coveW + 0.6, 0.06, 0.3), wallMat, 0, H - 0.25, coveZ + coveD / 2);
  mesh(new THREE.BoxGeometry(0.3, 0.06, coveD), wallMat, -coveW / 2, H - 0.25, coveZ);
  mesh(new THREE.BoxGeometry(0.3, 0.06, coveD), wallMat, coveW / 2, H - 0.25, coveZ);
  for (const [w, d, x, z] of [[coveW, 0.04, 0, coveZ - coveD / 2 + 0.17], [coveW, 0.04, 0, coveZ + coveD / 2 - 0.17], [0.04, coveD, -coveW / 2 + 0.17, coveZ], [0.04, coveD, coveW / 2 - 0.17, coveZ]] as const) {
    const strip = mesh(new THREE.BoxGeometry(w, 0.02, d), glow, x, H - 0.27, z);
    strip.castShadow = false;
  }

  // lampu gantung cincin emas di atas manekin utama
  const ring = new THREE.Group();
  ring.position.set(0, H - 1.25, -0.6);
  scene.add(ring);
  for (const [r, y] of [[1.15, 0], [0.8, 0.18]] as const) {
    mesh(new THREE.TorusGeometry(r, 0.025, 12, 96), gold, 0, y, 0, ring).rotation.x = Math.PI / 2;
    const lit = mesh(new THREE.TorusGeometry(r, 0.012, 8, 96), glow, 0, y - 0.03, 0, ring);
    lit.rotation.x = Math.PI / 2;
    lit.castShadow = false;
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.25, 4), gold, Math.cos(a) * 0.8, 0.8, Math.sin(a) * 0.8, ring);
  }

  // tembok samping dan depan dengan panel bingkai (wainscoting) dan lis emas tipis
  const sideWall = (sx: number) => {
    const w = mesh(new THREE.PlaneGeometry(Z1 - Z0, H), sideMat, sx * W, H / 2, (Z0 + Z1) / 2);
    w.rotation.y = -sx * (Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const zc = Z0 + 1.6 + i * 4.1;
      const frame = (y: number, h: number) => {
        for (const [bw, bh, dx, dy] of [[2.9, 0.05, 0, h / 2], [2.9, 0.05, 0, -h / 2], [0.05, h, -1.45, 0], [0.05, h, 1.45, 0]] as const) {
          const b = mesh(new THREE.BoxGeometry(0.04, bh, bw), trimMat, sx * (W - 0.02), y + dy, zc + dx);
          b.castShadow = false;
        }
      };
      frame(0.62, 0.8);
      frame(2.75, 2.6);
    }
    mesh(new THREE.BoxGeometry(0.06, 0.16, Z1 - Z0), trimMat, sx * (W - 0.03), 0.08, (Z0 + Z1) / 2); // plint
    mesh(new THREE.BoxGeometry(0.05, 0.03, Z1 - Z0), gold, sx * (W - 0.03), 1.18, (Z0 + Z1) / 2); // lis emas
    mesh(new THREE.BoxGeometry(0.2, 0.18, Z1 - Z0), trimMat, sx * (W - 0.1), H - 0.09, (Z0 + Z1) / 2); // kornis
  };
  sideWall(-1);
  sideWall(1);
  const front = mesh(new THREE.PlaneGeometry(2 * W, H), wallMat, 0, H / 2, Z1);
  front.rotation.y = Math.PI;

  // tembok jendela: tiga lengkung runcing terbuka ke taman, bingkai emas
  const ARCHES = [
    { x: 0, w: 2.7, spring: 2.7, apex: 4.4 },
    { x: -3.6, w: 1.9, spring: 2.3, apex: 3.6 },
    { x: 3.6, w: 1.9, spring: 2.3, apex: 3.6 },
  ];
  const back = new THREE.Shape();
  back.moveTo(-W, 0);
  back.lineTo(W, 0);
  back.lineTo(W, H);
  back.lineTo(-W, H);
  for (const a of ARCHES) back.holes.push(archPath(new THREE.Path(), a.x, a.w, a.spring, a.apex, 0.35));
  mesh(new THREE.ExtrudeGeometry(back, { depth: 0.4, bevelEnabled: false, curveSegments: 24 }), backMat, 0, 0, Z0 - 0.4);
  mesh(new THREE.BoxGeometry(2 * W, 0.16, 0.06), trimMat, 0, 0.08, Z0 + 0.03); // plint tembok jendela
  mesh(new THREE.BoxGeometry(2 * W, 0.18, 0.2), trimMat, 0, H - 0.09, Z0 + 0.1); // kornis
  for (const a of ARCHES) {
    const f = archPath(new THREE.Shape(), a.x, a.w + 0.14, a.spring, a.apex + 0.1, 0.35);
    f.holes.push(archPath(new THREE.Path(), a.x, a.w, a.spring, a.apex, 0.35));
    mesh(new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: false, curveSegments: 24 }), gold, 0, 0, Z0 + 0.01);
    mesh(new THREE.BoxGeometry(a.w + 0.3, 0.06, 0.5), stone, a.x, 0.35, Z0 - 0.15); // ambang jendela
    // kisi tipis: satu tiang tengah dan satu palang
    mesh(new THREE.BoxGeometry(0.03, a.apex - 0.45, 0.03), gold, a.x, 0.35 + (a.apex - 0.45) / 2, Z0 - 0.2);
    mesh(new THREE.BoxGeometry(a.w, 0.03, 0.03), gold, a.x, a.spring, Z0 - 0.2);
  }

  // logo Nayyara di tembok pintu masuk (terlihat saat berbalik) dan di atas jendela tengah
  const logoTex = own(new THREE.TextureLoader().load("/brand/nayyara-logo-clear.png"));
  logoTex.colorSpace = THREE.SRGBColorSpace;
  logoTex.anisotropy = 8;
  const logoMat = own(new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.6, metalness: 0.2 }));
  const logo = mesh(new THREE.PlaneGeometry(1.9, 0.99), logoMat, 0, 4.72, Z0 + 0.03);
  logo.scale.setScalar(0.62);
  logo.castShadow = false;
  const logo2 = mesh(new THREE.PlaneGeometry(1.9, 0.99), logoMat, 0, 2.9, Z1 - 0.02);
  logo2.rotation.y = Math.PI;
  logo2.castShadow = false;

  // alas manekin: utama lebih tinggi dengan cincin emas bergaris (seperti meja pusat di butik)
  for (const f of FIGURES) {
    const r = f.base > 0.2 ? 1.05 : 0.55;
    mesh(new THREE.CylinderGeometry(r, r, f.base, 64), stone, f.x, f.base / 2, f.z);
    mesh(new THREE.TorusGeometry(r, 0.012, 8, 96), gold, f.x, f.base, f.z).rotation.x = Math.PI / 2;
    if (f.base > 0.2) {
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const flute = mesh(new THREE.BoxGeometry(0.025, f.base - 0.04, 0.02), gold, f.x + Math.cos(a) * (r + 0.005), f.base / 2, f.z + Math.sin(a) * (r + 0.005));
        flute.rotation.y = -a;
        flute.castShadow = false;
      }
    }
  }

  // meja bundar dekat pintu: tumpukan mukena terlipat, vas, dan tanaman
  const table = new THREE.Group();
  table.position.set(-2.1, 0, 4.6);
  scene.add(table);
  mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.05, 64), stone, 0, 0.76, 0, table);
  mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.74, 16), gold, 0, 0.37, 0, table);
  mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.03, 32), gold, 0, 0.015, 0, table);
  const stack = (x: number, z: number, ids: string[], ry: number) => {
    ids.forEach((id, i) => {
      const color = new THREE.Color(PRODUCTS.find((p) => p.id === id)?.swatch.match(/#[0-9a-f]{6}/i)?.[0] ?? "#ddd");
      const b = mesh(new RoundedBoxGeometry(0.36, 0.05, 0.27, 3, 0.02), std({ color, roughness: 0.75, sheen: 0.4, sheenColor: color }), x, 0.81 + i * 0.052, z, table);
      b.rotation.y = ry + (i % 2 ? 0.04 : -0.03);
    });
  };
  stack(-0.25, 0.1, ["krem", "abu", "hijau", "floral-pink"], 0.3);
  stack(0.28, -0.18, ["navy", "maroon", "floral-ungu"], -0.4);
  // bangku panjang di dekat jendela
  mesh(new RoundedBoxGeometry(1.8, 0.12, 0.5, 3, 0.04), std({ color: "#ebe3d6", roughness: 0.95, sheen: 1, sheenColor: new THREE.Color("#fff") }), 0, 0.46, Z0 + 1.1);
  for (const x of [-0.8, 0.8]) mesh(new THREE.BoxGeometry(0.04, 0.4, 0.4), gold, x, 0.2, Z0 + 1.1);

  // ---------- interior tambahan ----------
  // tirai beludru krem di kedua sisi tiap jendela, diikat tali emas, dengan rel emas di atasnya
  const curtainW = (v: number) => {
    const tie = 0.32;
    if (v < tie) return 0.24 + (0.2 * (tie - v)) / tie; // melebar lagi ke lantai
    const k = (v - tie) / (1 - tie);
    return 0.24 + 0.46 * k * k * (3 - 2 * k);
  };
  const curtainH = H - 0.42;
  let phase = 0;
  for (const a of ARCHES) {
    const half = a.w / 2;
    for (const side of [-1, 1]) {
      const g = drape(curtainW, curtainH, 7, 0.035, (phase += 1.3));
      const c = mesh(g, velvet, a.x + side * (half + 0.3), 0, Z0 + 0.16);
      c.castShadow = true;
      mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 32), gold, a.x + side * (half + 0.3), curtainH * 0.32, Z0 + 0.16).scale.set(1, 0.35, 0.6);
    }
    mesh(new THREE.CylinderGeometry(0.018, 0.018, a.w + 1.2, 12), gold, a.x, curtainH + 0.02, Z0 + 0.18).rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) mesh(new THREE.SphereGeometry(0.04, 16, 12), gold, a.x + side * (a.w / 2 + 0.6), curtainH + 0.02, Z0 + 0.18);
  }

  // karpet di area duduk (kanan depan)
  const rugMap = own(rugTexture());
  const rug = mesh(new RoundedBoxGeometry(3.6, 0.018, 2.7, 2, 0.008), std({ map: rugMap, roughness: 1, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color("#fff8ec") }), 3.45, 0.009, 5.4);
  rug.castShadow = false;
  const roundRug = own(rugTexture(true));
  roundRug.center.set(0.5, 0.5);
  const rug2 = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.016, 64), std({ map: roundRug, roughness: 1, sheen: 0.8, sheenColor: new THREE.Color("#fff8ec") }), -2.1, 0.008, 4.6);
  rug2.castShadow = false;

  // rak gantung emas berisi mukena di gantungan (kiri)
  const rail = new THREE.Group();
  rail.position.set(-4.85, 0, 3.3);
  scene.add(rail);
  const railLen = 1.7;
  for (const dz of [-railLen / 2, railLen / 2]) {
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.86, 10), gold, 0, 0.93, dz, rail);
    mesh(new THREE.BoxGeometry(0.42, 0.02, 0.05), gold, 0, 0.01, dz, rail);
  }
  mesh(new THREE.CylinderGeometry(0.014, 0.014, railLen + 0.06, 10), gold, 0, 1.86, 0, rail).rotation.x = Math.PI / 2;
  const hung = ["krem", "abu", "hijau", "floral-pink", "navy", "floral-ungu", "maroon"];
  const garmentW = (v: number) => (v > 0.86 ? 0.16 + ((1 - v) / 0.14) * 0.3 : 0.46 + (0.86 - v) * 0.22);
  hung.forEach((id, i) => {
    const color = new THREE.Color(PRODUCTS.find((p) => p.id === id)?.swatch.match(/#[0-9a-f]{6}/i)?.[0] ?? "#ddd");
    const z = -railLen / 2 + 0.2 + i * ((railLen - 0.4) / (hung.length - 1));
    const gm = mesh(drape(garmentW, 1.2, 3, 0.01, i * 2.1), std({ color, roughness: 0.85, sheen: 0.6, sheenColor: color, side: THREE.DoubleSide }), 0, 0.6, z, rail);
    gm.rotation.y = Math.PI / 2 + (i % 2 ? 0.05 : -0.04);
    const hook = mesh(new THREE.TorusGeometry(0.035, 0.004, 6, 16, Math.PI * 1.4), gold, 0, 1.88, z, rail);
    hook.rotation.y = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.008, 0.008, 0.4), gold, 0, 1.8, z, rail).rotation.y = Math.PI / 2;
  });

  // lemari dinding terbuka berlampu dengan tumpukan mukena terlipat (kiri belakang pintu)
  const shelf = new THREE.Group();
  shelf.position.set(-W + 0.22, 0, 6.2);
  shelf.rotation.y = Math.PI / 2;
  scene.add(shelf);
  const sw = 2.3;
  const sh = 2.5;
  mesh(new THREE.BoxGeometry(sw, sh, 0.02), std({ color: "#e4d8c5", roughness: 0.8 }), 0, sh / 2, -0.19, shelf);
  for (const dx of [-sw / 2, 0, sw / 2]) mesh(new THREE.BoxGeometry(0.04, sh, 0.4), gold, dx, sh / 2, 0, shelf);
  const shelfStack = (x: number, y: number, ids: string[]) =>
    ids.forEach((id, i) => {
      const color = new THREE.Color(PRODUCTS.find((p) => p.id === id)?.swatch.match(/#[0-9a-f]{6}/i)?.[0] ?? "#ddd");
      const b = mesh(new RoundedBoxGeometry(0.4, 0.06, 0.3, 3, 0.025), std({ color, roughness: 0.8, sheen: 0.5, sheenColor: color }), x, y + 0.03 + i * 0.062, 0.02, shelf);
      b.rotation.y = i % 2 ? 0.05 : -0.04;
    });
  const SHELF_IDS = [["krem", "abu", "renda-sage"], ["navy", "hijau"], ["floral-pink", "floral-ungu", "krem"], ["maroon", "bordir-khaki"], ["abu", "pita-abu", "hijau"], ["floral-ungu", "navy", "krem"]];
  [0.55, 1.15, 1.75, 2.35].forEach((y, k) => {
    mesh(new THREE.BoxGeometry(sw, 0.035, 0.4), stone, 0, y, 0, shelf);
    const led = mesh(new THREE.BoxGeometry(sw - 0.1, 0.008, 0.02), glow, 0, y - 0.022, 0.17, shelf);
    led.castShadow = false;
    if (k < 3) {
      shelfStack(-sw / 4 - 0.12, y + 0.018, SHELF_IDS[k * 2]);
      shelfStack(sw / 4 + 0.1, y + 0.018, SHELF_IDS[k * 2 + 1]);
    }
  });

  // cermin lengkung berbingkai emas di tembok samping, memantulkan ruang (peta kubus dirender sekali setelah dimuat)
  const cubeRT = own(new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }));
  const cubeCam = new THREE.CubeCamera(0.1, 120, cubeRT);
  cubeCam.position.set(0, 1.6, -0.3);
  scene.add(cubeCam);
  const mirrorMat = std({ color: "#eeeae2", metalness: 1, roughness: 0.04, envMap: cubeRT.texture, envMapIntensity: 1 });
  for (const sx of [-1, 1]) {
    const glassShape = archPath(new THREE.Shape(), 0, 0.95, 2.0, 2.65, 0.75);
    const frameShape = archPath(new THREE.Shape(), 0, 1.09, 2.0, 2.76, 0.68);
    frameShape.holes.push(archPath(new THREE.Path(), 0, 0.95, 2.0, 2.65, 0.75));
    const g = mesh(new THREE.ShapeGeometry(glassShape, 24), mirrorMat, sx * (W - 0.025), 0, -0.25);
    g.rotation.y = -sx * (Math.PI / 2);
    g.castShadow = false;
    const f = mesh(new THREE.ExtrudeGeometry(frameShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 }), gold, sx * (W - 0.05), 0, -0.25);
    f.rotation.y = -sx * (Math.PI / 2);
  }
  let cubeDirty = 2;
  let ready = false;
  const refreshMirrors = () => {
    cubeDirty = 2;
  };

  // lampu dinding emas di antara panel tembok samping
  const sconceZ = [-4.35, 3.85];
  for (const sx of [-1, 1])
    for (const z of sconceZ) {
      if (sx === -1 && z > 3) continue; // tertutup lemari
      const x = sx * (W - 0.02);
      mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), gold, x, 2.35, z).rotation.z = Math.PI / 2;
      const arm = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), gold, x - sx * 0.1, 2.35, z);
      arm.rotation.z = Math.PI / 2;
      const shade = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 24, 1, true), glow, x - sx * 0.2, 2.44, z);
      shade.castShadow = false;
    }

  // lampu sorot tanam di plafon (di luar plafon turun)
  for (const x of [-4.6, 4.6])
    for (let z = Z0 + 1.5; z < Z1 - 0.5; z += 2.6) {
      const d = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 20), glow, x, H - 0.005, z);
      d.castShadow = false;
      mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 24), gold, x, H - 0.01, z).rotation.x = Math.PI / 2;
    }

  // ---------- luar: rumput, pagar semak, masjid ----------
  const lawnTex = own(lawn());
  const outside = mesh(new THREE.CircleGeometry(220, 48), std({ map: lawnTex, roughness: 1 }), 0, -0.01, Z0 - 2);
  outside.rotation.x = -Math.PI / 2;
  outside.castShadow = false;
  const path = mesh(new THREE.PlaneGeometry(3, 46), std({ color: "#d9ccb4", roughness: 0.9 }), 0, 0.005, Z0 - 24);
  path.rotation.x = -Math.PI / 2;
  path.castShadow = false;
  const mosque = own(buildMosque());
  mosque.group.position.set(0, 0, -58);
  scene.add(mosque.group);
  scene.fog = new THREE.Fog("#d8e2ea", 30, 200);

  // ---------- cahaya ----------
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -10, near: 1, far: 50 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 0, 1);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight("#fff8ee", "#d8cbb8", 0.6);
  scene.add(hemi);
  // lampu sorot plafon untuk tiap manekin + lampu gantung
  const spots: THREE.SpotLight[] = [];
  for (const f of FIGURES) {
    const s = new THREE.SpotLight("#ffe2b8", 0, 9, 0.42, 0.75, 1.4);
    s.position.set(f.x * 0.82, H - 0.05, f.z + 1.4);
    s.target.position.set(f.x, f.base + 1.0, f.z);
    scene.add(s, s.target);
    spots.push(s);
  }
  const chandelier = new THREE.PointLight("#ffd9a8", 0, 9, 1.6);
  chandelier.position.set(0, H - 1.3, -0.6);
  scene.add(chandelier);
  const CRYSTALS = [
    [3.45, 5.4],
    [-2.1, 4.6],
  ] as const;
  const warm: THREE.PointLight[] = [];
  for (const [x, z] of CRYSTALS) {
    const l = new THREE.PointLight("#ffd6a0", 0, 7, 1.6);
    l.position.set(x, H - 1.0, z);
    scene.add(l);
    warm.push(l);
  }
  for (const z of [-4.35, 3.85]) {
    const l = new THREE.PointLight("#ffd9ae", 0, 4, 1.8);
    l.position.set(W - 0.35, 2.5, z);
    scene.add(l);
    warm.push(l);
  }
  const l2 = new THREE.PointLight("#ffd9ae", 0, 4, 1.8);
  l2.position.set(-W + 0.35, 2.5, -4.35);
  scene.add(l2);
  warm.push(l2);
  const porch = new THREE.PointLight("#ffd29a", 0, 30, 1.2); // lampu taman di depan masjid (malam)
  porch.position.set(0, 3, -48);
  scene.add(porch);

  // ---------- suasana ----------
  const skies: Record<Atmosphere, THREE.Texture | null> = { pagi: null, senja: own(skyTexture("senja")), malam: own(skyTexture("malam")) };
  let atmosphere: Atmosphere = "pagi";
  const cur = { sunI: 0, env: 0, lamps: 0, exposure: 1, night: 0 };
  const goal = { ...cur };
  const sunColor = new THREE.Color();
  const sunColorGoal = new THREE.Color();
  const sunPos = new THREE.Vector3();
  const sunPosGoal = new THREE.Vector3();
  const fog = scene.fog as THREE.Fog;
  const fogGoal = new THREE.Color();
  let mirrorTimer: ReturnType<typeof setTimeout> | undefined;
  const setAtmosphere = (a: Atmosphere, instant = false) => {
    clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(refreshMirrors, instant ? 0 : 2200); // setelah peralihan cahaya selesai
    atmosphere = a;
    const l = LOOKS[a];
    Object.assign(goal, { sunI: l.sun.intensity, env: l.env, lamps: l.lamps, exposure: l.exposure, night: l.night });
    sunColorGoal.set(l.sun.color);
    sunPosGoal.fromArray(l.sun.pos);
    fogGoal.set(l.fog);
    scene.background = skies[a] ?? skies.pagi ?? new THREE.Color("#cfdbe6");
    scene.backgroundIntensity = a === "pagi" ? 1 : 1;
    if (instant) {
      Object.assign(cur, goal);
      sunColor.copy(sunColorGoal);
      sunPos.copy(sunPosGoal);
      fog.color.copy(fogGoal);
    }
  };

  const tick = (dt: number) => {
    const k = 1 - Math.exp(-dt * 2.5);
    for (const key of Object.keys(cur) as (keyof typeof cur)[]) cur[key] += (goal[key] - cur[key]) * k;
    sunColor.lerp(sunColorGoal, k);
    sunPos.lerp(sunPosGoal, k);
    fog.color.lerp(fogGoal, k);
    sun.color.copy(sunColor);
    sun.intensity = cur.sunI;
    sun.position.copy(sunPos);
    scene.environmentIntensity = cur.env;
    hemi.intensity = 0.15 + cur.env * 0.55;
    renderer.toneMappingExposure = cur.exposure;
    for (const s of spots) s.intensity = cur.lamps * 14;
    chandelier.intensity = cur.lamps * 6;
    for (const l of warm) l.intensity = cur.lamps * 3;
    glow.color.setRGB(1, 0.95, 0.84).multiplyScalar(0.7 + cur.lamps * 0.5);
    porch.intensity = cur.night * 60;
    mosque.setNight(cur.night);
    if (cubeDirty > 0 && ready) {
      cubeDirty--;
      cubeCam.update(renderer, scene);
    }
  };
  setAtmosphere("pagi", true);

  // ---------- muatan async: langit pagi, perabot, manekin ----------
  const figures: { id: string; product: string; mukena: Mukena | null; anchor: THREE.Vector3; group: THREE.Group }[] = FIGURES.map((f) => {
    const group = new THREE.Group();
    group.position.set(f.x, f.base, f.z);
    group.rotation.y = Math.atan2(0.4 - f.x, 5 - f.z); // menghadap ke arah pintu masuk
    scene.add(group);
    return { id: f.id, product: f.id, mukena: null, anchor: new THREE.Vector3(f.x, f.base + 1.32, f.z), group };
  });

  let done = 0;
  const total = figures.length + 2;
  const step = () => events.onProgress(++done / total);

  const sky = new HDRLoader().loadAsync("/textures/garden_2k.hdr").then((hdr) => {
    if (disposed) return hdr.dispose();
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    own(hdr);
    skies.pagi = hdr;
    scene.backgroundRotation.y = -1.494;
    if (atmosphere === "pagi") scene.background = hdr;
    step();
  });

  const furniture = (async () => {
    const place = async (name: string, x: number, z: number, ry = 0, s = 1, y = 0) => {
      const o = await envModel(name);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      o.scale.setScalar(s);
      scene.add(o);
      return o;
    };
    await Promise.all([
      place("potted_plant_02", -5.1, Z0 + 0.8, 0.4, 1.7),
      place("potted_plant_02", 5.1, Z0 + 0.8, 2.1, 1.7),
      place("potted_plant_02", 5.0, 8.3, 1, 1.5),
      place("antique_ceramic_vase_01", -2.1 + 0.05, 4.6 + 0.3, 0, 0.75, 0.785),
      place("potted_plant_04", -2.1 + 0.32, 4.6 + 0.28, 0, 1.2, 0.785),
      // ruang duduk: sofa, kursi berlengan, meja kopi marmer
      place("Sofa_01", W - 0.5, 5.4, -Math.PI / 2, 1.3),
      place("ArmChair_01", 3.5, 3.95, 0, 1.05),
      place("ArmChair_01", 3.0, 6.95, Math.atan2(3.45 - 3.0, 5.4 - 6.95), 1.05),
      place("coffee_table_round_01", 3.5, 5.4, 0, 0.95),
      place("book_encyclopedia_set_01", 3.35, 5.25, 0.4, 0.6, 0.465),
      place("brass_vase_03", 3.75, 5.6, 0, 1.6, 0.465),
      place("side_table_tall_01", W - 0.4, 3.95, 0, 1),
      place("potted_plant_04", W - 0.4, 3.95, 0, 1.3, 0.76),
      place("wicker_basket_02", -4.85, 4.45, 0.3, 1.1),
      place("ceramic_vase_01", -5.3, 8.6, 0, 1.8),
      // konsol di kedua sisi jendela, dengan jam, buku, vas, bingkai
      place("ClassicConsole_01", -W + 0.32, -5.2, Math.PI / 2, 1),
      place("ClassicConsole_01", W - 0.32, -5.2, -Math.PI / 2, 1),
      place("mantel_clock_01", -W + 0.3, -5.2, Math.PI / 2, 1.3, 0.95),
      place("book_encyclopedia_set_01", W - 0.3, -5.55, -Math.PI / 2, 0.55, 0.95),
      place("antique_ceramic_vase_01", W - 0.3, -4.75, 0, 0.8, 0.95),
      place("brass_vase_03", -W + 0.3, -5.7, 0, 1.6, 0.95),
      place("Lantern_01", -W + 0.3, -4.7, 0, 1.3, 0.95),
      place("fancy_picture_frame_01", -W + 0.03, -5.2, Math.PI / 2, 2.2, 1.55),
      place("fancy_picture_frame_01", W - 0.03, -5.2, -Math.PI / 2, 2.2, 1.55),
      // lampu kristal tergantung di atas ruang duduk dan meja pajang
      ...CRYSTALS.map(([x, z]) =>
        place("Chandelier_03", x, z, 0, 1.15, H - 1.04 * 1.15).then((o) =>
          o.traverse((m) => {
            // kaca transmisi butuh render ulang seluruh ruang tiap frame; ganti dengan kristal tembus pandang biasa
            if (m instanceof THREE.Mesh && /glass/i.test((m.material as THREE.Material).name)) {
              m.material = crystal;
              m.castShadow = false;
            }
          }),
        ),
      ),
      place("Lantern_01", -1.1, Z0 + 0.6, 0, 1.6, 0),
      place("Lantern_01", 1.1, Z0 + 0.6, 0.6, 1.6, 0),
    ]);
    // pagar semak di luar jendela dan di kaki masjid
    const parts = await envParts("shrub_04");
    const r = seeded(21);
    const m = new THREE.Object3D();
    for (const part of parts) {
      const row = new THREE.InstancedMesh(part.geometry, part.material, 60);
      for (let i = 0; i < 60; i++) {
        const far = i >= 30;
        const x = far ? -26 + (i - 30) * 1.8 : -14 + i * 1;
        if (!far && Math.abs(x) < 2.2) m.position.set(x < 0 ? -2.6 : 2.6, 0, Z0 - 3.5);
        else m.position.set(x, 0, far ? -50 + r() : Z0 - 3.5 + r() * 0.4);
        m.rotation.set(0, r() * Math.PI, 0);
        m.scale.setScalar(far ? 4 + r() * 1.5 : 2.2 + r());
        m.updateMatrix();
        row.setMatrixAt(i, m.matrix);
      }
      row.castShadow = true;
      scene.add(row);
    }
    step();
  })();

  const mannequins = Promise.all(
    figures.map(async (f) => {
      const m = await loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() });
      await m.setVariant(f.product);
      if (disposed) return m.dispose();
      f.mukena = m;
      f.group.add(m.group);
      step();
    }),
  );

  Promise.all([sky, furniture, mannequins]).then(
    () => {
      if (disposed) return;
      ready = true;
      refreshMirrors();
      events.onReady();
    },
    (err) => !disposed && events.onError(err),
  );

  /** Ganti kain satu manekin (dari panel produk). */
  const setFigureVariant = (index: number, product: string) => {
    const f = figures[index];
    if (!f) return;
    f.product = product;
    void f.mukena?.setVariant(product);
  };

  pmrem.dispose();
  return {
    scene,
    figures,
    setAtmosphere,
    setFigureVariant,
    tick,
    dispose: () => {
      disposed = true;
      clearTimeout(mirrorTimer);
      for (const f of figures) f.mukena?.dispose();
      owned.forEach((o) => o.dispose());
    },
  };
}

// ---------- kamera: seret untuk melihat, W A S D untuk berjalan, stasiun untuk berpindah ----------
const OBSTACLES = [
  ...FIGURES.map((f) => ({ x: f.x, z: f.z, r: f.base > 0.2 ? 1.45 : 0.95 })),
  { x: -2.1, z: 4.6, r: 1.1 },
  { x: 3.6, z: 5.4, r: 2.0 },
  { x: -4.85, z: 2.8, r: 0.75 },
  { x: -4.85, z: 3.8, r: 0.75 },
  { x: -5.5, z: 6.2, r: 1.25 },
  { x: -5.6, z: -5.2, r: 0.95 },
  { x: 5.6, z: -5.2, r: 0.95 },
  { x: 0, z: Z0 + 1.1, r: 1.1 },
];

export function createWalker(camera: THREE.PerspectiveCamera) {
  const pos = new THREE.Vector3();
  let yaw = 0;
  let pitch = 0;
  let from: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  let to: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  let t = 1;
  const keys = new Set<string>();

  const angles = (p: THREE.Vector3, look: THREE.Vector3) => {
    const d = look.clone().sub(p);
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
  };
  const goTo = (v: View, instant = false) => {
    const p = new THREE.Vector3(...v.pos);
    const a = angles(p, new THREE.Vector3(...v.look));
    if (instant) {
      pos.copy(p);
      yaw = a.yaw;
      pitch = a.pitch;
      t = 1;
      return;
    }
    // putar lewat jalur terpendek
    let y = a.yaw;
    while (y - yaw > Math.PI) y -= Math.PI * 2;
    while (y - yaw < -Math.PI) y += Math.PI * 2;
    from = { pos: pos.clone(), yaw, pitch };
    to = { pos: p, yaw: y, pitch: a.pitch };
    t = 0;
  };
  const look = (dx: number, dy: number) => {
    t = 1;
    yaw -= dx * 0.0042;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0036, -0.9, 0.75);
  };
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const update = (dt: number) => {
    if (t < 1 && from && to) {
      t = Math.min(1, t + dt / 1.7);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      pos.lerpVectors(from.pos, to.pos, e);
      yaw = THREE.MathUtils.lerp(from.yaw, to.yaw, e);
      pitch = THREE.MathUtils.lerp(from.pitch, to.pitch, e);
    } else if (keys.size) {
      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(-forward.z, 0, forward.x);
      const mv = new THREE.Vector3();
      if (keys.has("w")) mv.add(forward);
      if (keys.has("s")) mv.sub(forward);
      if (keys.has("d")) mv.add(right);
      if (keys.has("a")) mv.sub(right);
      if (keys.has("q")) yaw += dt * 1.4;
      if (keys.has("e")) yaw -= dt * 1.4;
      if (mv.lengthSq()) pos.addScaledVector(mv.normalize(), dt * 2.2);
      pos.x = THREE.MathUtils.clamp(pos.x, -W + 0.6, W - 0.6);
      pos.z = THREE.MathUtils.clamp(pos.z, Z0 + 0.8, Z1 - 0.6);
      for (const o of OBSTACLES) {
        const dx = pos.x - o.x;
        const dz = pos.z - o.z;
        const d = Math.hypot(dx, dz);
        if (d < o.r && d > 0) {
          pos.x = o.x + (dx / d) * o.r;
          pos.z = o.z + (dz / d) * o.r;
        }
      }
    }
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  };
  const key = (k: string, down: boolean) => {
    const map: Record<string, string> = { arrowup: "w", arrowdown: "s", arrowleft: "q", arrowright: "e" };
    const name = map[k.toLowerCase()] ?? k.toLowerCase();
    if (!"wasdqe".includes(name) || name.length !== 1) return false;
    if (down) {
      keys.add(name);
      t = 1;
    } else keys.delete(name);
    return true;
  };
  return { goTo, look, update, key, clearKeys: () => keys.clear() };
}
