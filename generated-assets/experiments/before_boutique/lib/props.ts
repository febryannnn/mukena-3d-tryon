import * as THREE from "three";
import { envModel } from "./envAssets";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Perabotan dan hiasan untuk photoshoot. Dibuat dari bentuk dasar: bunga organza raksasa, bangku bouclé, sajadah,
// cermin lengkung, meja display dengan tumpukan mukena terlipat, dan peralatan foto. Model asli Poly Haven (CC0):
// tanaman pot, meja kecil, vas, cermin ukir, rak, bingkai, ottoman, lentera (addRealProps di bawah).
// Semua koordinat dalam meter; model berdiri di (0, 0, 0).

type Track = { dispose: () => void };

class Props {
  group = new THREE.Group();
  private track: Track[] = [];
  mat<T extends THREE.Material>(m: T): T {
    this.track.push(m);
    return m;
  }
  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.track.push(g);
    return g;
  }
  tex<T extends THREE.Texture>(t: T): T {
    this.track.push(t);
    return t;
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.group, shadow = true) {
    const o = new THREE.Mesh(this.geo(g), m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  dispose() {
    this.track.forEach((t) => t.dispose());
  }
}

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

// ---------- bunga organza raksasa, menempel di tembok ----------
function organzaFlower(P: Props, radius: number, petalColor: number, seed: number) {
  const g = new THREE.Group();
  const r = rng(seed);
  const petalMat = P.mat(
    new THREE.MeshPhysicalMaterial({
      color: petalColor, roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.88,
      sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffe6dc), depthWrite: false,
    }),
  );
  const layers = [{ n: 11, len: 1.0, lift: 0.1 }, { n: 10, len: 0.8, lift: 0.22 }, { n: 8, len: 0.58, lift: 0.36 }];
  layers.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const shape = new THREE.Shape();
      const w = radius * 0.3 * L.len;
      const len = radius * L.len;
      shape.moveTo(0, 0);
      shape.bezierCurveTo(w * 1.1, len * 0.2, w * 1.3, len * 0.8, 0, len);
      shape.bezierCurveTo(-w * 1.3, len * 0.8, -w * 1.1, len * 0.2, 0, 0);
      const geo = P.geo(new THREE.ShapeGeometry(shape, 10));
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) { // kelopak melengkung seperti organza
        const y = pos.getY(k) / len;
        pos.setZ(k, radius * (L.lift * y + 0.18 * y * y * (0.6 + r() * 0.8)) + Math.sin(pos.getX(k) / w * 2.2) * 0.012 * radius * y);
      }
      geo.computeVertexNormals();
      const petal = new THREE.Mesh(geo, petalMat);
      petal.rotation.z = (i / L.n) * Math.PI * 2 + li * 0.3 + r() * 0.15;
      petal.position.z = li * radius * 0.05;
      petal.castShadow = true;
      g.add(petal);
    }
  });
  // pusat: manik-manik kuning tersusun spiral
  const beadMat = P.mat(new THREE.MeshStandardMaterial({ color: 0xd9d63c, roughness: 0.4 }));
  const beadGeo = P.geo(new THREE.SphereGeometry(radius * 0.04, 10, 8));
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, 170);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 170; i++) {
    const a = i * 2.39996; // sudut emas
    const rr = radius * 0.2 * Math.sqrt(i / 170);
    m4.setPosition(Math.cos(a) * rr, Math.sin(a) * rr, radius * (0.2 + 0.07 * (1 - i / 170)));
    beads.setMatrixAt(i, m4);
  }
  beads.castShadow = true;
  g.add(beads);
  return g;
}

// ---------- bangku bouclé ----------
function bench(P: Props) {
  const g = new THREE.Group();
  const fabric = P.mat(new THREE.MeshStandardMaterial({ color: 0xe5dccd, roughness: 0.98 }));
  const wood = P.mat(new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.5 }));
  P.mesh(new RoundedBoxGeometry(1.5, 0.22, 0.52, 4, 0.08), fabric, g).position.y = 0.43;
  P.mesh(new RoundedBoxGeometry(1.5, 0.1, 0.5, 3, 0.04), fabric, g).position.y = 0.3;
  for (const [x, z] of [[-0.62, -0.18], [0.62, -0.18], [-0.62, 0.18], [0.62, 0.18]]) {
    const leg = P.mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.25, 12), wood, g);
    leg.position.set(x, 0.125, z);
  }
  return g;
}

// ---------- sajadah (tekstur kanvas: mihrab dan bingkai emas) ----------
function prayerRug(P: Props) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 840;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1f4d46";
  g.fillRect(0, 0, 512, 840);
  g.strokeStyle = "#d8c28a";
  for (const [inset, w] of [[18, 10], [44, 3], [58, 2]] as const) {
    g.lineWidth = w;
    g.strokeRect(inset, inset, 512 - 2 * inset, 840 - 2 * inset);
  }
  g.fillStyle = "#2b6a60"; // mihrab (lengkungan)
  g.beginPath();
  g.moveTo(110, 760);
  g.lineTo(110, 300);
  g.bezierCurveTo(110, 170, 256, 130, 256, 110);
  g.bezierCurveTo(256, 130, 402, 170, 402, 300);
  g.lineTo(402, 760);
  g.closePath();
  g.fill();
  g.strokeStyle = "#d8c28a";
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = "#d8c28a";
  for (let i = 0; i < 9; i++) { // hiasan kecil di dalam mihrab
    g.beginPath();
    g.arc(256, 260 + i * 56, 9 - (i % 2) * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let x = 0; x < 512; x += 16) { // rumbai di dua ujung
    g.fillRect(x + 4, 0, 6, 14);
    g.fillRect(x + 4, 826, 6, 14);
  }
  const tex = P.tex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const rug = P.mesh(new THREE.PlaneGeometry(0.72, 1.18), P.mat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })), P.group, false);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.006;
  return rug;
}

// ---------- tanaman zaitun dalam pot (cadangan; kini diganti tanaman Poly Haven) ----------
export function olivePlant(P: Props, h: number, seed: number) {
  const g = new THREE.Group();
  const r = rng(seed);
  const pot = new THREE.LatheGeometry(
    [new THREE.Vector2(0, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0.24, 0.34), new THREE.Vector2(0.26, 0.4), new THREE.Vector2(0.23, 0.4), new THREE.Vector2(0, 0.37)],
    32,
  );
  P.mesh(pot, P.mat(new THREE.MeshStandardMaterial({ color: 0xd9cfbf, roughness: 0.8 })), g);
  const bark = P.mat(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }));
  const trunk = P.mesh(new THREE.CylinderGeometry(0.02, 0.035, h * 0.6, 8), bark, g);
  trunk.position.y = 0.38 + h * 0.3;
  const leafGeo = P.geo(new THREE.SphereGeometry(0.05, 8, 6));
  const leafMat = P.mat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  const n = 220;
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const rad = 0.42 * Math.sqrt(r()) * (0.5 + 0.5 * Math.sin((i / n) * Math.PI));
    const y = 0.38 + h * 0.45 + r() * h * 0.5;
    q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
    m4.compose(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad), q, new THREE.Vector3(1.6, 0.3, 0.7));
    leaves.setMatrixAt(i, m4);
    leaves.setColorAt(i, col.setHSL(0.22 + r() * 0.06, 0.25 + r() * 0.15, 0.32 + r() * 0.16));
  }
  leaves.castShadow = true;
  g.add(leaves);
  return g;
}

// ---------- meja kecil + vas pampas ----------
export function sideTable(P: Props) {
  const g = new THREE.Group();
  const wood = P.mat(new THREE.MeshStandardMaterial({ color: 0x4b3020, roughness: 0.45 }));
  P.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 40), wood, g).position.y = 0.55;
  P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.54, 12), wood, g).position.y = 0.27;
  P.mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.025, 32), wood, g).position.y = 0.0125;
  const vase = new THREE.LatheGeometry(
    [new THREE.Vector2(0, 0), new THREE.Vector2(0.07, 0), new THREE.Vector2(0.1, 0.1), new THREE.Vector2(0.07, 0.22), new THREE.Vector2(0.045, 0.3), new THREE.Vector2(0.06, 0.34), new THREE.Vector2(0.05, 0.34), new THREE.Vector2(0, 0.3)],
    32,
  );
  const vm = P.mesh(vase, P.mat(new THREE.MeshStandardMaterial({ color: 0xe9e1d3, roughness: 0.35 })), g);
  vm.position.y = 0.565;
  const r = rng(5);
  const stem = P.mat(new THREE.MeshStandardMaterial({ color: 0xb9a07a, roughness: 0.9 }));
  const plume = P.mat(new THREE.MeshStandardMaterial({ color: 0xeadfca, roughness: 1 }));
  for (let i = 0; i < 9; i++) {
    const tilt = (r() - 0.5) * 0.7;
    const len = 0.5 + r() * 0.35;
    const grp = new THREE.Group();
    grp.position.set(0, 0.9, 0);
    grp.rotation.set((r() - 0.5) * 0.5, r() * 6, tilt);
    const s = P.mesh(new THREE.CylinderGeometry(0.003, 0.004, len, 5), stem, grp);
    s.position.y = len / 2;
    const pl = P.mesh(new THREE.SphereGeometry(0.035, 10, 8), plume, grp);
    pl.scale.set(1, 4.2, 1);
    pl.position.y = len + 0.04;
    g.add(grp);
  }
  return g;
}

// ---------- cermin lengkung berdiri ----------
function archMirror(P: Props) {
  const g = new THREE.Group();
  const w = 0.62, hh = 1.55;
  const outline = (inset: number) => {
    const s = new THREE.Shape();
    const a = w / 2 - inset;
    s.moveTo(-a, 0.05 + inset);
    s.lineTo(a, 0.05 + inset);
    s.lineTo(a, hh - a);
    s.absarc(0, hh - a, a, 0, Math.PI, false);
    s.lineTo(-a, 0.05 + inset);
    return s;
  };
  const frame = new THREE.Shape(outline(0).getPoints(40));
  frame.holes.push(new THREE.Path(outline(0.04).getPoints(40)));
  P.mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.05, bevelEnabled: false }), P.mat(new THREE.MeshStandardMaterial({ color: 0x3a2518, roughness: 0.5 })), g);
  const glass = P.mesh(new THREE.ShapeGeometry(outline(0.04), 40), P.mat(new THREE.MeshStandardMaterial({ color: 0xd9dede, metalness: 1, roughness: 0.04, envMapIntensity: 1.5 })), g, false);
  glass.position.z = 0.03;
  return g;
}

// ---------- meja display dengan tumpukan mukena terlipat ----------
function displayTable(P: Props) {
  const g = new THREE.Group();
  const wood = P.mat(new THREE.MeshStandardMaterial({ color: 0x4b3020, roughness: 0.45 }));
  P.mesh(new RoundedBoxGeometry(1.3, 0.05, 0.55, 3, 0.015), wood, g).position.y = 0.76;
  for (const [x, z] of [[-0.58, -0.22], [0.58, -0.22], [-0.58, 0.22], [0.58, 0.22]]) {
    P.mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.74, 10), wood, g).position.set(x, 0.37, z);
  }
  const colors = [0xa9b3b2, 0x8b91a0, 0xa2988b, 0x29386b, 0x732433, 0xe0b3c7, 0x1a6b73, 0xede3cc];
  const r = rng(9);
  [-0.42, 0, 0.42].forEach((x, si) => {
    const n = 4 + si;
    for (let i = 0; i < n; i++) {
      const cloth = P.mat(new THREE.MeshStandardMaterial({ color: colors[(si * 3 + i) % colors.length], roughness: 0.75 }));
      const b = P.mesh(new RoundedBoxGeometry(0.34, 0.045, 0.26, 3, 0.018), cloth, g);
      b.position.set(x + (r() - 0.5) * 0.015, 0.785 + 0.022 + i * 0.046, (r() - 0.5) * 0.015);
      b.rotation.y = (r() - 0.5) * 0.08;
    }
  });
  return g;
}

// ---------- cyclorama: lantai melengkung ke dinding tanpa sambungan (latar studio dan kertas backdrop) ----------
export function cycloramaGeometry(width: number, zFront: number, zBack: number, radius: number, wallH: number) {
  const prof: [number, number][] = [[0, zFront], [0, zBack + radius]];
  for (let i = 1; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    prof.push([radius - radius * Math.cos(a), zBack + radius - radius * Math.sin(a)]);
  }
  prof.push([wallH, zBack]);
  const pos: number[] = [];
  const idx: number[] = [];
  const nx = 2;
  prof.forEach(([y, z]) => {
    for (let i = 0; i < nx; i++) pos.push(-width / 2 + (i / (nx - 1)) * width, y, z);
  });
  for (let j = 0; j < prof.length - 1; j++) {
    const a = j * nx, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------- kaki tiga + tiang (tripod kamera, stand lampu, stand backdrop) ----------
function tripod(P: Props, h: number, spread: number, hub: number, m: THREE.Material) {
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const top = new THREE.Vector3(0, hub, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = new THREE.Vector3(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    const d = top.clone().sub(foot);
    const leg = P.mesh(new THREE.CylinderGeometry(0.012, 0.01, d.length(), 8), m, g);
    leg.position.copy(foot).addScaledVector(d, 0.5);
    leg.quaternion.setFromUnitVectors(up, d.normalize());
  }
  P.mesh(new THREE.CylinderGeometry(0.014, 0.016, h - hub + 0.05, 10), m, g).position.y = (h + hub - 0.05) / 2;
  return g;
}

const standMetal = (P: Props) => P.mat(new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.4, metalness: 0.6 }));

// ---------- backdrop: gulungan kertas di dua stand, menjuntai melengkung ke lantai ----------
function backdrop(P: Props) {
  const g = new THREE.Group();
  const metal = standMetal(P);
  const W = 2.7, top = 2.6, zb = -1.7, rollR = 0.055;
  const paper = P.mat(new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.95, side: THREE.DoubleSide }));
  P.mesh(cycloramaGeometry(W, 1.0, zb, 0.45, top), paper, g, false).position.y = 0.003; // sedikit di atas lantai
  const roll = P.mesh(new THREE.CylinderGeometry(rollR, rollR, W + 0.06, 24), paper, g);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, top, zb - rollR);
  const bar = P.mesh(new THREE.CylinderGeometry(0.012, 0.012, W + 0.5, 10), metal, g);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, top, zb - rollR);
  for (const s of [-1, 1]) g.add(tripod(P, top + 0.04, 0.4, 0.4, metal).translateX(s * (W / 2 + 0.2)).translateZ(zb - rollR));
  return g;
}

// ---------- softbox persegi di stand lampu, menghadap +z ----------
function softbox(P: Props) {
  const g = tripod(P, 1.95, 0.45, 0.38, standMetal(P));
  const head = new THREE.Group();
  head.position.y = 1.95;
  head.rotation.x = 0.28; // menunduk ke arah model
  g.add(head);
  const black = P.mat(new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.8, side: THREE.DoubleSide }));
  const shell = P.mesh(new THREE.CylinderGeometry(0.57, 0.12, 0.42, 4, 1, true), black, head, false); // limas terpancung, muka 0,8 x 0,8 m
  shell.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  shell.position.z = 0.1;
  const diffuser = P.mesh(
    new THREE.PlaneGeometry(0.8, 0.8),
    P.mat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e6, emissiveIntensity: 1.3, roughness: 1 })),
    head,
    false,
  );
  diffuser.position.z = 0.312;
  const lamp = P.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 20), black, head);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.z = -0.18;
  return g;
}

// ---------- kamera foto di tripod, lensa menghadap +z ----------
function photoCamera(P: Props) {
  const metal = standMetal(P);
  const g = tripod(P, 1.3, 0.38, 0.85, metal);
  P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), metal, g).position.y = 1.3; // kepala tripod
  const body = new THREE.Group();
  body.position.y = 1.365;
  body.rotation.x = 0.12; // sedikit menunduk ke model
  g.add(body);
  const black = P.mat(new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.55 }));
  const rubber = P.mat(new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9 }));
  P.mesh(new RoundedBoxGeometry(0.15, 0.1, 0.075, 3, 0.012), black, body);
  P.mesh(new RoundedBoxGeometry(0.06, 0.04, 0.06, 3, 0.01), black, body).position.y = 0.06; // jendela bidik
  P.mesh(new RoundedBoxGeometry(0.035, 0.09, 0.085, 3, 0.012), rubber, body).position.set(-0.06, 0, 0.012); // pegangan
  const lens = P.mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.1, 24), black, body);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.0875;
  const ring = P.mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.03, 24), rubber, body);
  ring.rotation.x = Math.PI / 2;
  ring.position.z = 0.08;
  const glass = P.mesh(new THREE.CircleGeometry(0.03, 24), P.mat(new THREE.MeshStandardMaterial({ color: 0x0a0f1a, roughness: 0.05, metalness: 0.9 })), body, false);
  glass.position.z = 0.138;
  const screen = P.mesh(new THREE.PlaneGeometry(0.09, 0.06), P.mat(new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.2 })), body, false);
  screen.position.z = -0.0385;
  screen.rotation.y = Math.PI;
  return g;
}

export type BuiltProps = { group: THREE.Group; dispose: () => void };

/** R = setengah sisi ruang. butik = true: dekor tembok lengkap; false: hanya perabot lepas (latar studio). */
export function buildProps(R: number, butik: boolean): BuiltProps {
  const P = new Props();
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0, y = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    P.group.add(o);
    return o;
  };
  if (butik) {
    // bunga organza raksasa di tembok belakang, kanan panel kayu (seperti dekor foto butik)
    const flowers: [number, number, number, number, number][] = [[3.95, 2.55, 0.62, 0xf1cabf, 1], [3.3, 1.55, 0.42, 0xe9b9b0, 2], [4.5, 1.7, 0.36, 0xf4d5c9, 3]];
    flowers.forEach(([x, y, r, c, sd]) => put(organzaFlower(P, r, c, sd), x, -R + 0.08, 0, y));
    put(archMirror(P), -3.1, -R + 0.22, 0.0, 0).rotation.x = -0.1;
    put(displayTable(P), -R + 0.55, -2.2, Math.PI / 2);
    put(bench(P), R - 0.5, 2.3, -Math.PI / 2);
    prayerRug(P).position.set(-1.7, 0.006, 1.0);
    P.group.children[P.group.children.length - 1].rotation.z = 0.35;
  } else {
    put(bench(P), -2.9, -0.9, Math.PI / 2);
    prayerRug(P).position.set(-1.5, 0.006, 1.3);
    P.group.children[P.group.children.length - 1].rotation.z = 0.3;
  }
  // peralatan photoshoot: backdrop di belakang model, softbox searah lampu key (kiri-depan), kamera di kanan-depan.
  // Objek yang menghadap +z diputar ke model di (0, 0, 0): ry = atan2(-x, -z).
  const aim = (x: number, z: number) => Math.atan2(-x, -z);
  put(backdrop(P), 0, 0);
  put(softbox(P), -1.85, 2.35, aim(-1.85, 2.35));
  put(photoCamera(P), 1.5, 2.6, aim(1.5, 2.6));
  void addRealProps(P.group, R, butik).catch((err) => console.warn("[perabot] aset gagal dimuat", err));
  return { group: P.group, dispose: () => P.dispose() };
}

// ---------- perabot asli dari Poly Haven (CC0), lihat lib/envAssets.ts ----------
type Spot = { name: string; x: number; z: number; ry?: number; y?: number; scale?: number; on?: string };

const BUTIK: Spot[] = [
  { name: "potted_plant_02", x: 4.05, z: -4.1, scale: 1.6 },
  { name: "potted_plant_02", x: -4.1, z: 3.8, ry: 1.3, scale: 1.4 },
  { name: "side_table_01", x: 4.3, z: 0.9, ry: -Math.PI / 2 },
  { name: "antique_ceramic_vase_01", x: 4.3, z: 0.75, on: "side_table_01", scale: 0.8 },
  { name: "brass_vase_03", x: 4.3, z: 1.12, on: "side_table_01", scale: 1.1 },
  { name: "ornate_mirror_01", x: 4.77, z: -1.3, y: 1.0, ry: -Math.PI / 2, scale: 1.5 },
  { name: "wooden_display_shelves_01", x: -4.55, z: 1.0 },
  { name: "fancy_picture_frame_01", x: -4.78, z: 1.0, y: 2.15, ry: Math.PI / 2, scale: 1.3 },
  { name: "antique_ceramic_vase_01", x: -4.35, z: 2.25, scale: 1.7 },
  { name: "ceramic_vase_01", x: -4.4, z: -0.15, scale: 1.6 },
  { name: "Ottoman_01", x: -2.7, z: 2.2, ry: 0.5 },
  { name: "Lantern_01", x: -3.6, z: -1.2, scale: 1.8 },
  { name: "Lantern_01", x: -3.7, z: -3.3, ry: 0.7, scale: 1.5 },
  { name: "potted_plant_04", x: 2.2, z: -4.4, scale: 1.4 },
];

const STUDIO: Spot[] = [
  { name: "potted_plant_02", x: 2.9, z: -1.7, scale: 1.6 },
  { name: "side_table_01", x: 2.5, z: 0.4, ry: -0.5 },
  { name: "antique_ceramic_vase_01", x: 2.45, z: 0.3, on: "side_table_01", scale: 0.75 },
  { name: "potted_plant_04", x: 2.62, z: 0.6, on: "side_table_01" },
  { name: "ceramic_vase_01", x: -2.7, z: -2.1, scale: 1.7 },
  { name: "Ottoman_01", x: -2.2, z: 1.9, ry: 0.6 },
  { name: "Lantern_01", x: 1.9, z: 1.7, scale: 1.6 },
];

async function addRealProps(group: THREE.Group, R: number, butik: boolean) {
  const spots = butik ? BUTIK : STUDIO;
  const tops = new Map<string, number>(); // tinggi permukaan atas perabot, untuk menaruh benda di atasnya
  const models = await Promise.all(spots.map((s) => envModel(s.name)));
  spots.forEach((s, i) => {
    const o = models[i];
    o.scale.setScalar(s.scale ?? 1);
    o.rotation.y = s.ry ?? 0;
    o.position.set(s.x * (R / 4.8), s.y ?? (s.on ? (tops.get(s.on) ?? 0) : 0), s.z * (R / 4.8));
    group.add(o);
    if (!s.on) tops.set(s.name, new THREE.Box3().setFromObject(o).max.y);
  });
}
