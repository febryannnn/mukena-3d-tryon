import * as THREE from "three";
import { buildProps, cycloramaGeometry } from "./props";

// panggung photoshoot halaman produk: latar (cyclorama / ruang butik), environment softbox, dan bahan kain
// rig lampu fashion studio: key + fill + rim; kain memakai MeshPhysicalMaterial.sheen; kilap satin dari PMREM softbox

// latar cyclorama set krem/coklat (meter): lebar, tepi depan, tembok belakang, jari-jari lengkung, tinggi tembok
const CYCLORAMA = { width: 18, zFront: 9, zBack: -2.9, radius: 1.9, wallHeight: 9 };
const CYCLORAMA_LOOK = {
  krem: { color: 0xe6dfd4, roughness: 0.92 },
  coklat: { color: 0x7b5236, roughness: 0.85 },
};

// ruang butik tertutup 4 tembok, model di tengah
const BUTIK_ROOM = {
  halfSize: 4.8,
  wallHeight: 4.4,
  floorTextureRepeat: [4, 4],
  wallTextureRepeat: [4, 1.8],
  logoTexture: "/brand/nayyara-logo.png",
};

// panel cahaya di dalam environment softbox: ukuran, posisi, intensitas, warna
const SOFTBOX_PANELS: { w: number; h: number; pos: [number, number, number]; intensity: number; color?: number }[] = [
  { w: 4.5, h: 5, pos: [-5.5, 3.2, 4.5], intensity: 3.2, color: 0xfff3e6 }, // softbox besar (key), kiri-depan
  { w: 1.1, h: 5, pos: [6, 3, 2.5], intensity: 2.2, color: 0xeaf0ff }, // strip kanan (fill)
  { w: 4, h: 4, pos: [0, 7, 1], intensity: 1.8 }, // softbox atas
  { w: 1.2, h: 5, pos: [3.5, 3.5, -6], intensity: 3, color: 0xfff6ee }, // strip rim belakang-kanan
  { w: 6, h: 3, pos: [0, 0.2, 5], intensity: 0.6, color: 0xe9dccb }, // pantulan lantai hangat
];

// kilap kain: satin (roughness < satinBelow) vs katun
const FABRIC_FINISH = {
  satinBelow: 0.5,
  satin: { minRoughness: 0.42, sheen: 0.3, sheenRoughness: 0.4, sheenTint: 0.7, clearcoat: 0.06, specular: 0.55 },
  cotton: { sheen: 0.2, sheenRoughness: 0.8, sheenTint: 0.55, clearcoat: 0, specular: 0.4 },
  clearcoatRoughness: 0.5,
};

export type SetId = "krem" | "coklat" | "butik";

// pilihan set di tombol halaman produk
export const SETS: { id: SetId; label: string; swatch: string }[] = [
  { id: "krem", label: "Cream studio", swatch: "linear-gradient(#f1ece4, #cfc4b4)" },
  { id: "coklat", label: "Warm brown", swatch: "linear-gradient(#b07a50, #3b2416)" },
  { id: "butik", label: "Boutique room", swatch: "linear-gradient(90deg, #86898a 50%, #7a4f31 50%)" },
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
const LOOKS: Record<SetId, SetLook> = {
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

// ambil pengaturan cahaya sebuah set
export const lookOf = (id: SetId) => LOOKS[id];

// angka acak ber-seed (mulberry32): tekstur sama setiap kali dimuat
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// buat CanvasTexture berulang dari fungsi gambar 2D
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// lantai papan kayu: 6 papan, serat, sambungan
function woodFloorTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(11);
    const planks = 6;
    const pw = w / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 0.82 + r() * 0.3;
      const base = `rgb(${Math.round(128 * tone)},${Math.round(86 * tone)},${Math.round(54 * tone)})`;
      g.fillStyle = base;
      g.fillRect(p * pw, 0, pw, h);
      // serat kayu
      for (let i = 0; i < 90; i++) {
        const x = p * pw + r() * pw;
        g.strokeStyle = `rgba(${r() > 0.5 ? "60,36,18" : "170,120,80"},${0.05 + r() * 0.12})`;
        g.lineWidth = 0.6 + r() * 1.4;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (r() - 0.5) * 14, h * 0.3, x + (r() - 0.5) * 14, h * 0.7, x + (r() - 0.5) * 8, h);
        g.stroke();
      }
      // sambungan papan
      const seam = r() * h;
      g.fillStyle = "rgba(30,16,8,0.55)";
      g.fillRect(p * pw, seam, pw, 2);
      g.fillStyle = "rgba(20,10,4,0.7)";
      g.fillRect(p * pw, 0, 2, h);
    }
  });
}

// tembok terrazzo abu: serpihan batu + bintik
function stoneWallTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(23);
    g.fillStyle = "#7d807f";
    g.fillRect(0, 0, w, h);
    // serpihan terrazzo
    for (let i = 0; i < 2600; i++) {
      const x = r() * w, y = r() * h, s = 2 + r() * 11;
      const l = 70 + r() * 120;
      g.fillStyle = `rgba(${l},${l - 2},${l - 6},${0.35 + r() * 0.5})`;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s * 2);
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  });
}

// panel kayu walnut dengan serat vertikal
function walnutTexture() {
  return canvasTexture(512, 1024, (g, w, h) => {
    const r = rng(37);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "#3b2214");
    grad.addColorStop(0.5, "#4a2c19");
    grad.addColorStop(1, "#33200f");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w;
      g.strokeStyle = `rgba(${r() > 0.5 ? "20,10,4" : "120,76,44"},${0.05 + r() * 0.16})`;
      g.lineWidth = 0.6 + r() * 2;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 22, h * 0.3, x + (r() - 0.5) * 22, h * 0.7, x + (r() - 0.5) * 10, h);
      g.stroke();
    }
  });
}

export type BuiltSet = { group: THREE.Group; props: THREE.Group; dispose: () => void };

// bangun latar sesuai set: cyclorama (krem/coklat) atau ruang butik, ditambah perabot
export function buildSet(id: SetId): BuiltSet {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const add = <T extends THREE.Mesh>(m: T) => {
    m.receiveShadow = true;
    group.add(m);
    disposables.push(m.geometry, m.material as THREE.Material);
    return m;
  };

  if (id === "krem" || id === "coklat") {
    const look = CYCLORAMA_LOOK[id];
    const c = CYCLORAMA;
    const geo = cycloramaGeometry(c.width, c.zFront, c.zBack, c.radius, c.wallHeight);
    disposables.push(geo);
    add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: look.color, roughness: look.roughness, side: THREE.DoubleSide })));
  } else {
    // ruang butik: lantai kayu, tembok terrazzo, panel walnut di tiap tembok, papan logo di tembok belakang dan depan
    const R = BUTIK_ROOM.halfSize;
    const H = BUTIK_ROOM.wallHeight;
    const floorTex = woodFloorTexture();
    floorTex.repeat.set(...(BUTIK_ROOM.floorTextureRepeat as [number, number]));
    const stoneTex = stoneWallTexture();
    stoneTex.repeat.set(...(BUTIK_ROOM.wallTextureRepeat as [number, number]));
    const wood = walnutTexture();
    const logoTex = new THREE.TextureLoader().load(BUTIK_ROOM.logoTexture);
    logoTex.colorSpace = THREE.SRGBColorSpace;
    logoTex.anisotropy = 8;
    disposables.push(floorTex, stoneTex, wood, logoTex);

    const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0 })));
    floor.rotation.x = -Math.PI / 2;
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.9 });
    const ceil = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), ceilMat));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H;
    const wallMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.75 });
    const panelMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.6 });
    const boardMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.55, emissive: 0xffffff, emissiveMap: logoTex, emissiveIntensity: 0.18 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.5 });
    disposables.push(wallMat, panelMat, slotMat, trimMat, boardMat, frameMat, ceilMat);

    // satu tembok lengkap; kerangka lokal (x ke kanan sepanjang tembok, z keluar dari tembok ke dalam ruang)
    const wall = (rotY: number, pos: [number, number], withLogo: boolean) => {
      const g = new THREE.Group();
      g.rotation.y = rotY;
      g.position.set(pos[0], 0, pos[1]);
      const w = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), wallMat));
      w.position.y = H / 2;
      g.add(w);
      const panel = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 0.12), panelMat));
      panel.position.set(withLogo ? 1.6 : 0, 1.8, 0.06);
      g.add(panel);
      const slot = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.05), slotMat));
      slot.position.set((withLogo ? 1.6 : 0) - 1.3, 1.9, 0.14);
      g.add(slot);
      const trim = add(new THREE.Mesh(new THREE.BoxGeometry(2 * R, 0.12, 0.2), trimMat));
      trim.position.set(0, 0.06, 0.1);
      g.add(trim);
      if (withLogo) {
        const frame = add(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 0.05), frameMat));
        frame.position.set(-2.4, 2.1, 0.03);
        g.add(frame);
        const board = add(new THREE.Mesh(new THREE.PlaneGeometry(2.64, 1.37), boardMat));
        board.position.set(-2.4, 2.1, 0.06);
        g.add(board);
      }
      group.add(g);
    };
    // tembok belakang, depan, kiri, kanan
    wall(0, [0, -R], true);
    wall(Math.PI, [0, R], true);
    wall(Math.PI / 2, [-R, 0], false);
    wall(-Math.PI / 2, [R, 0], false);
  }
  // perabot dan hiasan (bisa dimatikan dari tombol Props)
  const props = buildProps(BUTIK_ROOM.halfSize, id === "butik");
  group.add(props.group);
  return {
    group,
    props: props.group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      props.dispose();
    },
  };
}

// environment softbox: adegan kotak cahaya yang di-PMREM, supaya kilap satin memantulkan softbox seperti di studio
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 14), new THREE.MeshBasicMaterial({ color: 0x14110f, side: THREE.BackSide }));
  room.position.y = 3;
  env.add(room);
  const panel = (w: number, h: number, pos: [number, number, number], intensity: number, color = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide, toneMapped: false }),
    );
    m.position.set(...pos);
    m.lookAt(0, 1.2, 0);
    env.add(m);
  };
  for (const p of SOFTBOX_PANELS) panel(p.w, p.h, p.pos, p.intensity, p.color);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.03).texture;
  pmrem.dispose();
  env.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return tex;
}

// ubah material GLB (Standard) menjadi MeshPhysicalMaterial supaya bisa diberi sheen/clearcoat
export function toPhysical(m: THREE.Material): THREE.MeshPhysicalMaterial {
  const s = m as THREE.MeshStandardMaterial;
  const p = new THREE.MeshPhysicalMaterial({
    name: s.name,
    color: s.color.clone(),
    map: s.map,
    roughness: s.roughness,
    metalness: s.metalness,
    side: s.side,
    alphaTest: s.alphaTest,
    transparent: s.transparent,
  });
  p.userData = { ...s.userData };
  return p;
}

// kilap kain: satin berkilau lembut, katun berbulu halus dan kusam; sheen berwarna kain supaya tepinya tidak seperti susu
export function finishFabric(m: THREE.MeshPhysicalMaterial, rough: number, tint = "#c8c8c8") {
  const satin = rough < FABRIC_FINISH.satinBelow;
  const f = satin ? FABRIC_FINISH.satin : FABRIC_FINISH.cotton;
  m.roughness = satin ? Math.max(rough, FABRIC_FINISH.satin.minRoughness) : rough;
  m.sheen = f.sheen;
  m.sheenRoughness = f.sheenRoughness;
  m.sheenColor.set(tint).multiplyScalar(f.sheenTint);
  m.clearcoat = f.clearcoat;
  m.clearcoatRoughness = FABRIC_FINISH.clearcoatRoughness;
  m.specularIntensity = f.specular;
  m.needsUpdate = true;
}
