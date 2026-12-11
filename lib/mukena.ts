import * as THREE from "three";
import { loadGLB, prepareMeshes } from "./loadModel";
import { createStudioEnvironment, finishFabric, toPhysical } from "./stage";

// memuat model mukena (public/models) dan mengganti kainnya; dipakai butik, halaman produk, dan pembuat gambar katalog
// daftar kain dibaca dari variants.json (dibuat scripts/make_variants.py)

// lokasi berkas model dan daftar kain
const VARIANTS_JSON = "/textures/variants.json";
const DEFAULT_POSE = "base";
const poseModelPath = (pose: string) => `/models/pose-${pose}.glb`;
const bordirModelPath = (pose: string) => `/models/pose-${pose}-bordir.glb`;
const ownModelPath = (name: string) => `/models/${name}.glb`;

// produk yang punya model wanita ber-rig sendiri (scripts/build_mukena_human.py, build_mukena_pose.py), bukan kain di manekin
const OWN_MODEL: Record<string, string> = {
  "batik-sogan": "wanita-batik",
  "pita-abu": "wanita-pita",
  "taupe-bunga": "wanita-taupe",
  "rose-rumbai": "wanita-rose",
  "pita-lavender": "wanita-lavender",
};

// bahan kulit manekin dan kilap renda/bordir
const MANNEQUIN_SKIN = { roughness: 0.55, sheen: 0.25, sheenRoughness: 0.7, sheenColor: 0xffd6c2 };
const TRIM_SHEEN = { sheen: 0.3, sheenRoughness: 0.8 };

// lampu studio tiga titik untuk TurnViewer dan gambar katalog
const STUDIO = {
  environmentIntensity: 0.5,
  key: { color: 0xfff0e0, intensity: 1.9, position: [-2.8, 3.6, 3.6] as const },
  keyShadow: { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16, bias: -0.0004, normalBias: 0.02 },
  fill: { color: 0xe4ecff, intensity: 0.45, position: [3.2, 1.8, 3] as const },
  rim: { color: 0xffffff, intensity: 1.2, position: [2.4, 3.4, -3.2] as const },
  hemi: { sky: 0xfaf3ea, ground: 0xc9bcab, intensity: 0.35 },
  floor: { radius: 5, shadowOpacity: 0.18 },
};

type Part = { src: string; tile: number | null };
export type Variant = {
  id: string;
  label: string;
  swatch: string;
  kain: Part;
  rok: Part;
  rough: number;
  trim: { color: string; renda: boolean; garis: boolean; tali: boolean };
  fabric?: { normal: string; rough: string; tile: number; scale: number };
  bordir: { color: string; tex?: string | null; normal?: string } | null;
};
export type VariantConfig = { tex_w_m: number; tex_h_m: number; default: string; variants: Variant[] };

// daftar kain, diunduh sekali
let configPromise: Promise<VariantConfig> | null = null;
export function loadVariants() {
  configPromise ??= fetch(VARIANTS_JSON).then((r) => {
    if (!r.ok) throw new Error(`variants.json ${r.status}`);
    return r.json() as Promise<VariantConfig>;
  });
  return configPromise;
}

// model wanita: bayangan aktif, tepi bergelombang/alis/bulu mata jadi potong-alfa
function loadOwnModel(name: string) {
  return loadGLB(ownModelPath(name)).then((g) => {
    prepareMeshes(g);
    return g;
  });
}

// setVariant: pasang kain, selesai setelah semua gambar termuat; panggilan terbaru yang menang
export type Mukena = {
  group: THREE.Group;
  setVariant: (id: string) => Promise<void>;
  dispose: () => void;
};

// cache tekstur bersama semua manekin (butik memuat 5 sekaligus): dekode dan unggah ke GPU sekali, tidak di-dispose
const texLoader = new THREE.TextureLoader();
const textures = new Map<string, Promise<THREE.Texture>>();

export async function loadMukena(opts: { anisotropy: number; pose?: string; onProgress?: (r: number) => void }): Promise<Mukena> {
  const pose = opts.pose ?? DEFAULT_POSE;
  const [cfg, model] = await Promise.all([loadVariants(), loadGLB(poseModelPath(pose), opts.onProgress)]);

  // muat tekstur kain; data = true untuk peta normal/roughness (nilai mentah, bukan warna)
  const texture = (p: Part, data = false) => {
    const src = p.src.replace("{pose}", pose);
    const key = `${src}|${p.tile ?? "full"}|${data}`;
    let t = textures.get(key);
    if (!t) {
      t = texLoader.loadAsync(src).then((tex) => {
        // tekstur glTF tidak dibalik secara vertikal
        tex.flipY = false;
        tex.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = opts.anisotropy;
        // UV kain dalam satuan "satu tekstur penuh"; ubin kecil diulang sesuai ukuran nyatanya
        if (p.tile) tex.repeat.set(cfg.tex_w_m / p.tile, cfg.tex_h_m / p.tile);
        return tex;
      });
      textures.set(key, t);
    }
    return t;
  };

  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const mesh = (name: string) => model.getObjectByName(name) as THREE.Mesh | undefined;

  // kulit manekin
  const manekin = mesh("mannequin");
  if (manekin) {
    const skin = toPhysical(manekin.material as THREE.Material);
    skin.roughness = MANNEQUIN_SKIN.roughness;
    skin.sheen = MANNEQUIN_SKIN.sheen;
    skin.sheenRoughness = MANNEQUIN_SKIN.sheenRoughness;
    skin.sheenColor.set(MANNEQUIN_SKIN.sheenColor);
    manekin.material = skin;
  }

  // kain telekung dan rok (rok boleh bermotif berbeda dari telekung)
  const tel = mesh("mukena_telekung");
  const rok = mesh("mukena_rok");
  if (!tel || !rok) throw new Error("model tanpa telekung/rok");
  const kain = toPhysical(tel.material as THREE.Material);
  tel.material = kain;
  const kainRok = kain.clone();
  rok.material = kainRok;

  // renda, garis, dan tali (dinyalakan per varian)
  const renda = mesh("mukena_renda");
  let trim: THREE.MeshPhysicalMaterial | null = null;
  if (renda) {
    trim = toPhysical(renda.material as THREE.Material);
    trim.sheen = TRIM_SHEEN.sheen;
    trim.sheenRoughness = TRIM_SHEEN.sheenRoughness;
    renda.material = trim;
  }
  const garis = mesh("mukena_garis");
  const tali = mesh("mukena_tali");

  // bordir: model terpisah, baru dimuat saat varian pertama yang memakainya dipilih
  let bordir: THREE.Group | null = null;
  let bordirPromise: Promise<THREE.Group> | null = null;
  const loadBordir = () => {
    bordirPromise ??= loadGLB(bordirModelPath(pose)).then((g) => {
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const m = toPhysical(o.material as THREE.Material);
          m.alphaTest = 0.5;
          m.transparent = false;
          m.side = THREE.DoubleSide;
          m.sheen = TRIM_SHEEN.sheen;
          m.sheenRoughness = TRIM_SHEEN.sheenRoughness;
          m.userData.origMap = m.map;
          o.material = m;
          o.castShadow = true;
        }
      });
      g.visible = false;
      model.add(g);
      bordir = g;
      return g;
    });
    return bordirPromise;
  };

  // wadah: manekin (`model`) dan model wanita bergantian tampil di dalamnya
  const holder = new THREE.Group();
  holder.add(model);
  const own = new Map<string, Promise<THREE.Group>>();
  const showOnly = (shown: THREE.Object3D) => holder.children.forEach((c) => (c.visible = c === shown));

  let latest = 0;
  const setVariant = async (id: string) => {
    // produk dengan model wanita sendiri
    const name = OWN_MODEL[id];
    if (name) {
      const turn = ++latest;
      let p = own.get(name);
      if (!p) {
        p = loadOwnModel(name).then((g) => {
          g.visible = false;
          holder.add(g);
          return g;
        });
        own.set(name, p);
      }
      const g = await p;
      if (turn === latest) showOnly(g);
      return;
    }
    // produk kain di manekin: muat semua tekstur dulu, lalu pasang sekaligus
    const v = cfg.variants.find((x) => x.id === id) ?? cfg.variants[0];
    const turn = ++latest;
    const f = v.fabric;
    const [mapKain, mapRok, nrm, rgh, lace, laceNrm] = await Promise.all([
      texture(v.kain),
      texture(v.rok),
      f ? texture({ src: f.normal, tile: f.tile }, true) : null,
      f ? texture({ src: f.rough, tile: f.tile }, true) : null,
      v.bordir?.tex ? texture({ src: v.bordir.tex, tile: null }) : null,
      v.bordir?.normal ? texture({ src: v.bordir.normal, tile: null }, true) : null,
      v.bordir ? loadBordir() : null,
    ]);
    if (turn !== latest) return;
    showOnly(model);
    for (const [mat, map] of [[kain, mapKain], [kainRok, mapRok]] as const) {
      mat.map = map;
      finishFabric(mat, v.rough, v.trim.color);
      if (f && nrm && rgh) {
        mat.normalMap = nrm;
        mat.normalScale.set(f.scale, f.scale);
        mat.roughnessMap = rgh;
        // peta roughness menyimpan nilai sebenarnya
        mat.roughness = 1;
      }
      mat.needsUpdate = true;
    }
    trim?.color.set(v.trim.color);
    if (renda) renda.visible = v.trim.renda;
    if (garis) garis.visible = v.trim.garis;
    if (tali) tali.visible = v.trim.tali;
    const b = bordir as THREE.Group | null;
    if (b) {
      b.visible = !!v.bordir;
      if (v.bordir) {
        const color = v.bordir.color;
        b.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const m = o.material as THREE.MeshPhysicalMaterial;
          m.map = lace ?? (m.userData.origMap as THREE.Texture);
          m.normalMap = laceNrm;
          m.color.set(color);
          m.needsUpdate = true;
        });
      }
    }
  };

  return {
    group: holder,
    setVariant,
    dispose: () => {
      latest++;
      // geometri dipakai bersama (lib/loadModel.ts); yang dibuang hanya bahan milik salinan ini
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m instanceof THREE.MeshPhysicalMaterial && m.dispose());
        }
      });
    },
  };
}

// scene studio tiga titik (key + fill + rim + hemi) dengan lantai penangkap bayangan; latar tembus pandang
export function createStudio(renderer: THREE.WebGLRenderer, shadowSize = 2048, opts: { floor?: boolean } = {}) {
  // renderer: tone mapping netral + bayangan PCF
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // scene dengan environment softbox
  const scene = new THREE.Scene();
  const env = createStudioEnvironment(renderer);
  scene.environment = env;
  scene.environmentIntensity = STUDIO.environmentIntensity;

  // lampu key (memberi bayangan), fill, rim, hemisphere
  const key = new THREE.DirectionalLight(STUDIO.key.color, STUDIO.key.intensity);
  key.position.set(...STUDIO.key.position);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  const { bias, normalBias, ...bounds } = STUDIO.keyShadow;
  Object.assign(key.shadow.camera, bounds);
  key.shadow.bias = bias;
  key.shadow.normalBias = normalBias;
  const fill = new THREE.DirectionalLight(STUDIO.fill.color, STUDIO.fill.intensity);
  fill.position.set(...STUDIO.fill.position);
  const rim = new THREE.DirectionalLight(STUDIO.rim.color, STUDIO.rim.intensity);
  rim.position.set(...STUDIO.rim.position);
  const hemi = new THREE.HemisphereLight(STUDIO.hemi.sky, STUDIO.hemi.ground, STUDIO.hemi.intensity);

  // lantai tak terlihat yang hanya menampilkan bayangan
  const floor = new THREE.Mesh(new THREE.CircleGeometry(STUDIO.floor.radius, 64), new THREE.ShadowMaterial({ opacity: STUDIO.floor.shadowOpacity }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(key, fill, rim, hemi);
  if (opts.floor !== false) scene.add(floor);
  return {
    scene,
    dispose: () => {
      env.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      key.shadow.map?.dispose();
    },
  };
}
