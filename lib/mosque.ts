import * as THREE from "three";
import { mergeStatic } from "./merge";

// masjid di ujung taman butik dari bentuk dasar Three.js: serambi berlengkung runcing, gerbang utama,
// kubah bawang di atas tambur, kubah samping, dan dua menara; satuan meter, muka masjid menghadap +z

// warna bahan: [warna, roughness, metalness, cahaya siang]
const MOSQUE_MATERIALS = {
  wall: ["#f4ecdc", 0.8, 0, 0.1],
  shade: ["#e2d3b8", 0.85, 0, 0.08],
  dome: ["#4f9a8c", 0.32, 0.25, 0.08],
  gold: ["#d9ac55", 0.28, 0.85, 0.15],
  dark: ["#5b4838", 0.9, 0, 0],
} as const;

// malam hari: warna pintu/jendela menyala dan tambahan cahaya tiap bahan saat night = 1
const MOSQUE_NIGHT = { windowColor: "#ffc777", windowGlow: 1.6, wall: 0.25, gold: 0.6, dome: 0.35 };

// garis lengkung runcing (dipakai juga untuk jendela butik): tengah cx, lebar w, kaki tegak setinggi spring, puncak di apex
export function archPath<T extends THREE.Path>(p: T, cx: number, w: number, spring: number, apex: number, base = 0): T {
  const h = w / 2;
  p.moveTo(cx - h, base);
  p.lineTo(cx - h, spring);
  p.quadraticCurveTo(cx - h, spring + (apex - spring) * 0.7, cx, apex);
  p.quadraticCurveTo(cx + h, spring + (apex - spring) * 0.7, cx + h, spring);
  p.lineTo(cx + h, base);
  p.lineTo(cx - h, base);
  return p;
}

// profil kubah bawang, jari-jari 1
const DOME = (
  [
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
  ] as const
).map(([x, y]) => new THREE.Vector2(x, y));

export function buildMosque() {
  const group = new THREE.Group();
  const owned: { dispose: () => void }[] = [];
  // material dengan emissive sewarna (agar bisa "menyala" saat malam)
  const mat = (color: string, roughness: number, metalness = 0, glow = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow });
    owned.push(m);
    return m;
  };
  const wall = mat(...MOSQUE_MATERIALS.wall);
  const shade = mat(...MOSQUE_MATERIALS.shade);
  const dome = mat(...MOSQUE_MATERIALS.dome);
  const gold = mat(...MOSQUE_MATERIALS.gold);
  const dark = mat(...MOSQUE_MATERIALS.dark);

  // tambah mesh ke grup masjid pada posisi (x, y, z); di akhir semuanya digabung per bahan
  const meshes: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = group) => {
    owned.push(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  // balok dengan alas di y
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
  const extrude = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });

  // kubah + puncak emas berbulan sabit
  const crown = (x: number, y: number, z: number, r: number, m = dome) => {
    add(new THREE.LatheGeometry(DOME, 40), m, x, y, z).scale.setScalar(r);
    add(new THREE.TorusGeometry(r * 0.96, r * 0.05, 8, 40), gold, x, y + 0.02, z).rotation.x = Math.PI / 2;
    const tip = y + r * 1.5;
    add(new THREE.CylinderGeometry(r * 0.02, r * 0.035, r * 0.42, 8), gold, x, tip + r * 0.18, z);
    add(new THREE.SphereGeometry(r * 0.075, 12, 10), gold, x, tip + r * 0.12, z);
    const moon = add(new THREE.TorusGeometry(r * 0.15, r * 0.032, 8, 24, Math.PI * 1.5), gold, x, tip + r * 0.55, z);
    moon.rotation.z = Math.PI * 0.75;
  };

  // gerigi (merlon) sepanjang tepi atap
  const parapet = (x0: number, x1: number, y: number, z: number) => {
    const n = Math.floor((x1 - x0) / 0.55);
    for (let i = 0; i <= n; i++) add(new THREE.ConeGeometry(0.17, 0.42, 4), wall, x0 + ((x1 - x0) * i) / n, y + 0.21, z);
  };

  // alas bertingkat
  box(25, 0.3, 11, shade, 0, 0, 0);
  box(24, 0.3, 10, wall, 0, 0.3, 0);
  const floor = 0.6;

  // ruang utama + serambi depan berlengkung di kiri dan kanan gerbang
  box(17, 4.2, 6, wall, 0, floor, -1.2);
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(-3.1, 0);
    shape.lineTo(3.1, 0);
    shape.lineTo(3.1, 3.5);
    shape.lineTo(-3.1, 3.5);
    for (const cx of [-2, 0, 2]) shape.holes.push(archPath(new THREE.Path(), cx, 1.45, 1.7, 2.9, 0.02));
    const x = side * 5.6;
    add(extrude(shape, 0.45), wall, x, floor, 2.6);
    // bidang gelap di dalam serambi
    box(6.2, 3.4, 0.1, dark, x, floor, 1.86);
    box(6.4, 0.28, 1.5, shade, x, floor + 3.5, 2.3);
    parapet(x - 3, x + 3, floor + 3.78, 2.9);
  }
  parapet(-8.4, 8.4, floor + 4.2, 1.7);

  // gerbang utama (pishtaq)
  const portal = new THREE.Shape();
  portal.moveTo(-2.6, 0);
  portal.lineTo(2.6, 0);
  portal.lineTo(2.6, 6.2);
  portal.lineTo(-2.6, 6.2);
  portal.holes.push(archPath(new THREE.Path(), 0, 3.2, 3.2, 5.4, 0.02));
  add(extrude(portal, 1), wall, 0, floor, 2.4);
  box(3.4, 5.4, 0.1, shade, 0, floor, 2.45);
  const door = new THREE.Shape();
  archPath(door, 0, 1.7, 2.1, 3.3);
  add(extrude(door, 0.1), dark, 0, floor, 2.5);
  // bingkai emas di sekeliling lengkung gerbang
  const frame = archPath(new THREE.Shape(), 0, 3.5, 3.2, 5.62);
  frame.holes.push(archPath(new THREE.Path(), 0, 3.2, 3.2, 5.4, 0.02));
  add(extrude(frame, 0.08), gold, 0, floor, 3.4);
  box(5.4, 0.3, 1.2, shade, 0, floor + 6.2, 2.9);
  parapet(-2.4, 2.4, floor + 6.5, 3.3);
  for (const x of [-2.6, 2.6]) {
    add(new THREE.CylinderGeometry(0.16, 0.18, 7.2, 12), wall, x, floor + 3.6, 3.45);
    crown(x, floor + 7.2, 3.45, 0.26, gold);
  }

  // tambur berjendela + kubah utama
  const drumY = floor + 4.2;
  add(new THREE.CylinderGeometry(3.15, 3.3, 2.1, 32), wall, 0, drumY + 1.05, -1.4);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const win = archPath(new THREE.Shape(), 0, 0.42, 0.65, 1.05);
    const m = add(extrude(win, 0.08), dark, Math.sin(a) * 3.2, drumY + 0.5, -1.4 + Math.cos(a) * 3.2);
    m.rotation.y = a;
  }
  add(new THREE.CylinderGeometry(3.3, 3.3, 0.22, 40), gold, 0, drumY + 2.15, -1.4);
  crown(0, drumY + 2.25, -1.4, 3.05);

  // kubah samping
  for (const x of [-6.3, 6.3]) {
    add(new THREE.CylinderGeometry(1.5, 1.6, 1, 24), wall, x, drumY + 0.5, -1);
    crown(x, drumY + 1, -1, 1.45);
  }

  // dua menara bersegi delapan dengan dua balkon
  for (const x of [-11, 11]) {
    box(1.9, 2.4, 1.9, wall, x, floor, 1.2);
    let y = floor + 2.4;
    for (const [r, h] of [[0.72, 4.2], [0.58, 3.4]] as const) {
      add(new THREE.CylinderGeometry(r * 0.92, r, h, 8), wall, x, y + h / 2, 1.2);
      y += h;
      add(new THREE.CylinderGeometry(r * 1.5, r * 0.95, 0.35, 16), shade, x, y + 0.17, 1.2);
      add(new THREE.CylinderGeometry(r * 1.5, r * 1.5, 0.4, 16, 1, true), wall, x, y + 0.55, 1.2);
      add(new THREE.TorusGeometry(r * 1.5, 0.045, 8, 32), gold, x, y + 0.76, 1.2).rotation.x = Math.PI / 2;
      y += 0.35;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), wall, x + Math.sin(a) * 0.45, y + 0.65, 1.2 + Math.cos(a) * 0.45);
    }
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.2, 16), shade, x, y + 1.4, 1.2);
    crown(x, y + 1.5, 1.2, 0.6);
  }

  // sekitar 150 mesh masjid menjadi 5 mesh (satu per bahan)
  owned.push(...mergeStatic(meshes, group));

  // atur suasana malam (k = 0 siang .. 1 malam): jendela dan pintu menyala hangat, dinding disorot lampu taman
  const setNight = (k: number) => {
    const N = MOSQUE_NIGHT;
    dark.emissive.set(N.windowColor);
    dark.emissiveIntensity = k * N.windowGlow;
    wall.emissiveIntensity = MOSQUE_MATERIALS.wall[3] + k * N.wall;
    gold.emissiveIntensity = MOSQUE_MATERIALS.gold[3] + k * N.gold;
    dome.emissiveIntensity = MOSQUE_MATERIALS.dome[3] + k * N.dome;
  };
  return { group, setNight, dispose: () => owned.forEach((o) => o.dispose()) };
}
