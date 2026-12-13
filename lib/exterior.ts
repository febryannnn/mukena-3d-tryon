// tampak luar butik: rumah modern (plester putih, kisi kayu, jendela kaca dengan etalase mukena, pintu pivot kayu)
// di taman. Ditampilkan sebelum masuk; klik pintu membukanya dan kamera berjalan masuk.
// satuan meter; fasad di z = 0, pengunjung datang dari +z
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { envModel, envParts } from "./envAssets";

export const DOOR = { width: 1.9, height: 3.3 };
/** lama animasi masuk (detik): pintu terbuka lalu kamera berjalan menembusnya */
export const ENTER_SECONDS = 2.6;

const VIEW = { fov: 42, halfWidth: 7.6, minDistance: 14.5, maxDistance: 27, eye: 1.9, lookY: 2.9 };
const SKY = { url: "/textures/garden_1k.hdr", rotation: -1.494, intensity: 0.75, blur: 0.02 };
const DISPLAY = [
  // etalase di balik kaca: gambar mukena (berlatar transparan), x tengah
  { still: "bassamah-sage", x: -5.0 },
  { still: "mazaya-original", x: -3.2 },
  { still: "tazzana-maroon", x: 3.3 },
  { still: "daniyah-navy", x: 5.0 },
];

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

// acak yang bisa diulang, supaya tampilan sama setiap dimuat
function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const woodTexture = (repeat: [number, number]) =>
  canvasTexture(256, 1024, (g) => {
    const r = seeded(7);
    g.fillStyle = "#8a5a37";
    g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 420; i++) {
      const x = r() * 256;
      g.strokeStyle = r() > 0.5 ? `rgba(60,34,18,${0.08 + r() * 0.22})` : `rgba(196,146,100,${0.05 + r() * 0.18})`;
      g.lineWidth = 0.5 + r() * 2.5;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= 1024; y += 64) g.lineTo(x + Math.sin(y / 170 + i) * 3, y);
      g.stroke();
    }
  }, repeat);

// paving batu alam dengan nat
const stoneTexture = (repeat: [number, number]) =>
  canvasTexture(512, 512, (g) => {
    const r = seeded(11);
    g.fillStyle = "#8d877c";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 4; row++)
      for (let col = -1; col < 4; col++) {
        const x = col * 170 + (row % 2) * 85;
        const l = 70 + r() * 8;
        g.fillStyle = `hsl(36 14% ${l}%)`;
        g.fillRect(x + 3, row * 128 + 3, 164, 122);
        for (let k = 0; k < 140; k++) {
          g.fillStyle = `rgba(90,80,66,${r() * 0.12})`;
          g.fillRect(x + 3 + r() * 160, row * 128 + 3 + r() * 118, 2, 2);
        }
      }
  }, repeat);

const lawnTexture = () =>
  canvasTexture(512, 512, (g) => {
    const r = seeded(3);
    g.fillStyle = "#5f7a3c";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = `hsl(${78 + r() * 30} ${28 + r() * 25}% ${24 + r() * 26}%)`;
      g.lineWidth = 1;
      const x = r() * 512;
      const y = r() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 6);
      g.stroke();
    }
  }, [60, 60]);

// dalam toko dilihat dari luar: dinding hangat bercahaya, lipatan tirai di tepi
const showroomTexture = () =>
  canvasTexture(512, 512, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, "#fff0d4");
    bg.addColorStop(0.55, "#e6c99f");
    bg.addColorStop(1, "#8f7250");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 90; x += 18) {
      for (const sx of [x, 512 - x - 18]) {
        const fold = g.createLinearGradient(sx, 0, sx + 18, 0);
        fold.addColorStop(0, "rgba(255,248,232,0.75)");
        fold.addColorStop(1, "rgba(150,120,86,0.55)");
        g.fillStyle = fold;
        g.fillRect(sx, 0, 18, 512);
      }
    }
  });

export type Exterior = ReturnType<typeof createExterior>;

export function createExterior(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.1, 400);
  const owned: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(x: T) => (owned.push(x), x);
  let disposed = false;

  const std = (o: THREE.MeshPhysicalMaterialParameters) => own(new THREE.MeshPhysicalMaterial(o));
  const loader = new THREE.TextureLoader();
  const tex = (url: string, rx = 1, ry = 1, srgb = false) => {
    const t = own(loader.load(url));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const plaster = std({ color: "#eee8dd", roughness: 0.95, normalMap: tex("/textures/interior/white_plaster_02_nor_gl_1k.webp", 3, 2), normalScale: new THREE.Vector2(0.6, 0.6) });
  const wood = std({ map: own(woodTexture([1, 1])), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const woodDark = std({ map: wood.map, color: "#b9a08c", roughness: 0.6 });
  const frame = std({ color: "#221d19", metalness: 0.6, roughness: 0.42 });
  const gold = std({ color: "#c9a46a", metalness: 1, roughness: 0.26 });
  const glass = std({ color: "#dfe9ea", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16, envMapIntensity: 2.6, depthWrite: false });
  const paving = std({ map: own(stoneTexture([2, 9])), roughness: 0.78 });
  const step = std({ map: own(stoneTexture([3, 0.4])), roughness: 0.7 });
  const lawn = std({ map: own(lawnTexture()), roughness: 1 });
  const glow = own(new THREE.MeshBasicMaterial({ color: "#ffe3b4" }));
  const showroom = own(new THREE.MeshBasicMaterial({ map: own(showroomTexture()), color: "#d9d0c4" }));

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene, shadow = true) => {
    own(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // kotak dari batas kiri-kanan, bawah-atas, belakang-depan
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material) =>
    add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  // tanah: rumput, jalan setapak, teras dan anak tangga
  add(new THREE.CircleGeometry(90, 64), lawn, 0, -0.02, 0, scene, false).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(2.6, 22), paving, 0, 0, 12.2, scene, false).rotation.x = -Math.PI / 2;
  box(-2.3, 2.3, 0, 0.1, -0.3, 1.9, step);
  box(-2.7, 2.7, 0, 0.05, 1.9, 2.3, step);

  // lantai bawah: pilar plester di antara dua jendela besar dan ceruk pintu
  const H = 3.9;
  const half = DOOR.width / 2;
  box(-6.6, -6.0, 0, H, -0.5, 0, plaster);
  box(6.0, 6.6, 0, H, -0.5, 0, plaster);
  box(-2.3, -half, 0.1, H, -0.6, -0.1, woodDark);
  box(half, 2.3, 0.1, H, -0.6, -0.1, woodDark);
  box(-half, half, DOOR.height + 0.1, H, -0.6, -0.1, woodDark);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -6.0 : 2.3;
    const x1 = s < 0 ? -2.3 : 6.0;
    box(x0, x1, 0, 0.32, -0.3, 0.02, plaster); // ambang bawah
    box(x0, x1, 3.45, H, -0.5, 0, plaster);
    // dalam toko: latar bercahaya dan lantai etalase
    add(new THREE.PlaneGeometry(x1 - x0, H), showroom, (x0 + x1) / 2, H / 2, -1.5, scene, false);
    box(x0, x1, 0.28, 0.34, -1.5, -0.2, step);
    box(x0 - 0.05, x0, 0.32, H, -1.55, -0.3, plaster);
    box(x1, x1 + 0.05, 0.32, H, -1.55, -0.3, plaster);
    // kaca dan kusen
    add(new THREE.PlaneGeometry(x1 - x0, 3.13), glass, (x0 + x1) / 2, 1.885, -0.08, scene, false);
    for (const x of [x0 + 0.03, x0 + (x1 - x0) / 2, x1 - 0.03]) box(x - 0.03, x + 0.03, 0.32, 3.45, -0.1, -0.02, frame);
    for (const y of [0.35, 2.78, 3.42]) box(x0, x1, y - 0.03, y + 0.03, -0.1, -0.02, frame);
  }

  // etalase: mukena dari gambar katalog
  for (const d of DISPLAY) {
    const mat = own(new THREE.MeshBasicMaterial({ transparent: true, color: "#e8ded0", visible: false }));
    mat.map = own(loader.load(`/stills/${d.still}-penuh.webp`, () => (mat.visible = true)));
    mat.map.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(2.25, 3.0), mat, d.x, 1.78, -0.85, scene, false);
  }

  // pelat lantai, kanopi di atas pintu dan lampu tanamnya
  box(-7.0, 7.0, H, H + 0.28, -3.5, 0.35, plaster);
  box(-2.6, 2.6, 3.62, 3.78, -0.1, 1.55, frame);
  box(-2.6, 2.6, 3.58, 3.62, 1.51, 1.56, gold);
  for (const x of [-1.6, 0, 1.6]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 24), glow, x, 3.61, 0.75, scene, false);

  // lantai atas: volume menjorok dengan kisi kayu vertikal dan jendela pita
  const U0 = H + 0.28;
  const U1 = U0 + 2.7;
  box(-6.4, 3.6, U0, U1, -3.4, 0.55, plaster);
  box(3.6, 6.4, U0, U1 - 0.5, -3.4, -0.4, plaster);
  box(-6.7, 3.9, U1, U1 + 0.16, -3.6, 0.95, frame); // atap datar
  box(3.9, 6.7, U1 - 0.5, U1 - 0.36, -3.6, -0.1, frame);
  // kisi kayu di kiri
  box(-6.25, -2.0, U0 + 0.14, U1 - 0.14, 0.55, 0.58, woodDark);
  for (let x = -6.2; x < -2.0; x += 0.19) box(x, x + 0.08, U0 + 0.14, U1 - 0.14, 0.58, 0.68, wood);
  // jendela pita di kanan kisi
  add(new THREE.PlaneGeometry(4.6, 1.75), showroom, 0.8, U0 + 1.35, 0.56, scene, false);
  add(new THREE.PlaneGeometry(4.6, 1.75), std({ color: "#32414a", roughness: 0.04, metalness: 0.4, transparent: true, opacity: 0.55, envMapIntensity: 2.2 }), 0.8, U0 + 1.35, 0.6, scene, false);
  for (const x of [-1.5, -0.35, 0.8, 1.95, 3.1]) box(x - 0.025, x + 0.025, U0 + 0.45, U0 + 2.25, 0.56, 0.64, frame);
  for (const y of [U0 + 0.47, U0 + 2.23]) box(-1.52, 3.12, y - 0.025, y + 0.025, 0.56, 0.64, frame);
  // pagar kaca balkon kanan
  add(new THREE.PlaneGeometry(2.8, 0.9), glass, 5.0, U1 - 0.5 + 0.62, -0.15, scene, false);

  // papan nama di dinding atas pintu
  const logoMat = own(new THREE.MeshBasicMaterial({ transparent: true, visible: false }));
  logoMat.map = own(loader.load("/brand/nayyara-logo-clear.png", () => (logoMat.visible = true)));
  logoMat.map.colorSpace = THREE.SRGBColorSpace;
  box(-1.0, 1.0, U0 + 0.1, U0 + 0.42, 0.55, 0.56, plaster);
  box(4.0, 6.0, U0 + 0.55, U0 + 1.65, -0.42, -0.37, gold);
  add(new THREE.PlaneGeometry(1.9, 1.0), own(new THREE.MeshBasicMaterial({ color: "#f4ede0" })), 5.0, U0 + 1.1, -0.36, scene, false);
  add(new THREE.PlaneGeometry(1.75, 0.91), logoMat, 5.0, U0 + 1.1, -0.35, scene, false);

  // ceruk di balik pintu: cahaya hangat dari dalam
  add(new THREE.PlaneGeometry(DOOR.width + 0.1, H), showroom, 0, H / 2, -1.6, scene, false);
  box(-half - 0.05, half + 0.05, DOOR.height + 0.1, H, -1.6, -0.6, plaster);
  box(-half - 0.05, -half, 0.1, DOOR.height + 0.1, -1.6, -0.55, plaster);
  box(half, half + 0.05, 0.1, DOOR.height + 0.1, -1.6, -0.55, plaster);
  box(-half, half, 0.08, 0.12, -1.6, -0.2, step);

  // pintu pivot kayu dengan alur vertikal dan gagang emas panjang
  const hinge = new THREE.Group();
  hinge.position.set(-half + 0.02, 0.11, -0.2);
  scene.add(hinge);
  const w = DOOR.width - 0.04;
  const h = DOOR.height - 0.03;
  const doorMeshes: THREE.Object3D[] = [add(new THREE.BoxGeometry(w, h, 0.09), wood, w / 2, h / 2, 0, hinge)];
  for (let x = 0.24; x < w - 0.1; x += 0.24) doorMeshes.push(add(new THREE.BoxGeometry(0.012, h - 0.12, 0.012), frame, x, h / 2, 0.047, hinge, false));
  doorMeshes.push(add(new THREE.CylinderGeometry(0.022, 0.022, 1.3, 16), gold, w - 0.22, 1.45, 0.13, hinge));
  for (const y of [0.9, 2.0]) doorMeshes.push(add(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10), gold, w - 0.22, y, 0.085, hinge));
  for (const mesh of doorMeshes) if (mesh instanceof THREE.Mesh) mesh.userData.door = true;

  // tembok taman rendah di kedua sisi
  for (const s of [-1, 1]) {
    box(s < 0 ? -15 : 6.6, s < 0 ? -6.6 : 15, 0, 1.05, -0.4, -0.15, plaster);
    box(s < 0 ? -15 : 6.6, s < 0 ? -6.6 : 15, 1.05, 1.11, -0.44, -0.11, woodDark);
  }

  // cahaya: matahari sore, langit, lampu teras
  const sun = new THREE.DirectionalLight("#ffe9c8", 3.0);
  sun.position.set(-9, 12, 11);
  sun.target.position.set(0, 1, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 13, bottom: -9, near: 1, far: 45 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target, new THREE.HemisphereLight("#dfeaff", "#6f6a4a", 0.55));
  const porch = new THREE.PointLight("#ffcf94", 6, 5, 1.6);
  porch.position.set(0, 3.35, 0.7);
  const inner = new THREE.PointLight("#ffdcae", 7, 5, 1.6);
  inner.position.set(0, 2.4, -1.0);
  scene.add(porch, inner);

  // langit dan pantulan dari HDR taman
  scene.background = new THREE.Color("#cfdbe6");
  scene.backgroundRotation.y = scene.environmentRotation.y = SKY.rotation;
  scene.environmentIntensity = SKY.intensity;
  const sky = new HDRLoader().loadAsync(SKY.url).then((hdr) => {
    if (disposed) return hdr.dispose();
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    own(hdr);
    scene.background = scene.environment = hdr;
    scene.backgroundBlurriness = SKY.blur;
  });

  // tanaman: pot di kanan-kiri pintu, semak di kaki tembok, rumpun rumput di tepi jalan
  const garden = (async () => {
    const place = async (name: string, x: number, z: number, s: number, ry = 0, y = 0) => {
      const o = await envModel(name);
      o.position.set(x, y, z);
      o.scale.setScalar(s);
      o.rotation.y = ry;
      scene.add(o);
    };
    await Promise.all([
      place("potted_plant_02", -1.85, 0.75, 1.5, 0.4, 0.1),
      place("potted_plant_02", 1.85, 0.75, 1.5, 2.6, 0.1),
      place("Lantern_01", -1.55, 2.7, 1),
      place("Lantern_01", 1.55, 2.7, 1),
      place("Lantern_01", -1.55, 6.2, 1),
      place("Lantern_01", 1.55, 6.2, 1),
    ]);
    const r = seeded(29);
    const m = new THREE.Object3D();
    const scatter = async (name: string, count: number, at: (i: number) => [number, number, number], tint = 1) => {
      for (const part of await envParts(name)) {
        const mat = own((part.material as THREE.MeshStandardMaterial).clone());
        mat.color.multiplyScalar(tint);
        const row = new THREE.InstancedMesh(part.geometry, mat, count);
        for (let i = 0; i < count; i++) {
          const [x, z, s] = at(i);
          m.position.set(x, 0, z);
          m.rotation.set(0, r() * Math.PI * 2, 0);
          m.scale.setScalar(s);
          m.updateMatrix();
          row.setMatrixAt(i, m.matrix);
        }
        row.castShadow = row.receiveShadow = true;
        own(row);
        scene.add(row);
      }
    };
    const side = (i: number) => (i % 2 ? 1 : -1);
    await Promise.all([
      scatter("shrub_04", 24, (i) => [side(i) * (2.9 + Math.floor(i / 2) * 0.33), 0.45 + r() * 0.3, 0.9 + r() * 0.5]),
      scatter("shrub_sorrel_01", 40, (i) => [side(i) * (6.9 + Math.floor(i / 2) * 0.42), 0.1 + r() * 0.5, 2 + r()]),
      scatter("fern_02", 14, (i) => [side(i) * (6.4 + r() * 3.5), 1 + r() * 2.5, 0.8 + r() * 0.5]),
      scatter("grass_medium_01", 36, (i) => [side(i) * (1.55 + r() * 0.45), 2.6 + Math.floor(i / 2) * 0.55, 0.55 + r() * 0.35], 2.4),
      scatter("celandine_01", 30, (i) => [side(i) * (2.6 + r() * 4), 1.1 + r() * 1.2, 1 + r() * 0.8]),
    ]);
  })();

  const ready = Promise.all([sky, garden]).then(() => undefined);

  // kamera: jarak mengikuti bentuk layar supaya seluruh rumah terlihat
  let distance = VIEW.minDistance;
  const resize = (width: number, height: number) => {
    camera.aspect = width / height;
    distance = THREE.MathUtils.clamp(VIEW.halfWidth / (Math.tan(THREE.MathUtils.degToRad(VIEW.fov / 2)) * camera.aspect), VIEW.minDistance, VIEW.maxDistance);
    camera.updateProjectionMatrix();
  };

  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  /** true bila titik layar (-1..1) mengenai pintu */
  const hitsDoor = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    return ray.intersectObjects(doorMeshes, false).length > 0;
  };

  let entering = -1; // detik sejak pintu diklik; -1 = belum
  let done: (() => void) | null = null;
  const enter = (onDone: () => void) => {
    if (entering >= 0) return;
    entering = 0;
    done = onDone;
  };
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const from = new THREE.Vector3();
  const target = new THREE.Vector3();

  const tick = (dt: number) => {
    renderer.toneMappingExposure = 1;
    look.lerp(pointer, 1 - Math.exp(-dt * 3));
    from.set(look.x * 1.1, VIEW.eye + look.y * 0.4, distance);
    target.set(0, VIEW.lookY, 0);
    if (entering >= 0) {
      entering += dt;
      const t = Math.min(1, entering / ENTER_SECONDS);
      hinge.rotation.y = ease(Math.min(1, t / 0.55)) * 1.45; // pintu membuka ke dalam
      const walk = ease(THREE.MathUtils.clamp((t - 0.2) / 0.8, 0, 1));
      from.lerp(new THREE.Vector3(0.15, 1.65, -0.35), walk);
      target.lerp(new THREE.Vector3(0, 1.6, -3), walk);
      if (t >= 1 && done) {
        const cb = done;
        done = null;
        cb();
      }
    }
    camera.position.copy(from);
    camera.lookAt(target);
  };

  return {
    scene,
    camera,
    ready,
    resize,
    tick,
    hitsDoor,
    enter,
    /** posisi kursor (-1..1) untuk gerak parallax halus */
    point: (x: number, y: number) => pointer.set(x, y),
    dispose: () => {
      disposed = true;
      owned.forEach((o) => o.dispose());
      sun.shadow.dispose();
    },
  };
}
