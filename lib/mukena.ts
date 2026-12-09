import * as THREE from "three";
import { loadGLB } from "./loadModel";
import { createStudioEnvironment, finishFabric, toPhysical } from "./stage";

// Memuat model mukena (public/models) dan mengganti kainnya. Dipakai bersama oleh hero, penampil produk,
// dan pembuat gambar katalog. Daftar kain dibaca dari /textures/variants.json (scripts/make_variants.py).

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

let configPromise: Promise<VariantConfig> | null = null;
export function loadVariants() {
  configPromise ??= fetch("/textures/variants.json").then((r) => {
    if (!r.ok) throw new Error(`variants.json ${r.status}`);
    return r.json() as Promise<VariantConfig>;
  });
  return configPromise;
}

// Produk yang punya model sendiri pada model wanita ber-rig (scripts/build_mukena_human.py
// dan build_mukena_pose.py), bukan kain di manekin.
const OWN_MODEL: Record<string, string> = {
  "batik-sogan": "wanita-batik",
  "pita-abu": "wanita-pita",
  "taupe-bunga": "wanita-taupe",
  "rose-rumbai": "wanita-rose",
  "pita-lavender": "wanita-lavender",
};

function loadOwnModel(name: string) {
  return loadGLB(`/models/${name}.glb`).then((g) => {
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true;
      o.receiveShadow = true;
      // tepi bergelombang, alis, dan bulu mata: potong alfa supaya urutan gambarnya benar
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.transparent) {
          m.transparent = false;
          m.alphaTest = 0.5;
          m.depthWrite = true;
          m.needsUpdate = true;
        }
      }
    });
    return g;
  });
}

export type Mukena = {
  group: THREE.Group;
  /** Pasang kain; selesai setelah semua gambar termuat. Panggilan terbaru yang menang. */
  setVariant: (id: string) => Promise<void>;
  dispose: () => void;
};

// Tekstur dipakai bersama semua manekin (butik memuat 5 sekaligus), jadi dekode dan unggahan GPU terjadi sekali.
// shortcut: tidak pernah di-dispose, jumlah berkasnya tetap kecil; ubah jadi refcount bila varian bertambah banyak.
const texLoader = new THREE.TextureLoader();
const textures = new Map<string, Promise<THREE.Texture>>();

export async function loadMukena(opts: { anisotropy: number; pose?: string; onProgress?: (r: number) => void }): Promise<Mukena> {
  const pose = opts.pose ?? "base";
  const [cfg, model] = await Promise.all([loadVariants(), loadGLB(`/models/pose-${pose}.glb`, opts.onProgress)]);

  // data = true untuk peta normal/roughness: nilai mentah, bukan warna
  const texture = (p: Part, data = false) => {
    const src = p.src.replace("{pose}", pose);
    const key = `${src}|${p.tile ?? "full"}|${data}`;
    let t = textures.get(key);
    if (!t) {
      t = texLoader.loadAsync(src).then((tex) => {
        tex.flipY = false; // tekstur glTF tidak dibalik secara vertikal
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
  const manekin = mesh("mannequin");
  if (manekin) {
    const skin = toPhysical(manekin.material as THREE.Material);
    skin.roughness = 0.55;
    skin.sheen = 0.25;
    skin.sheenRoughness = 0.7;
    skin.sheenColor.set(0xffd6c2);
    manekin.material = skin;
  }
  const tel = mesh("mukena_telekung");
  const rok = mesh("mukena_rok");
  if (!tel || !rok) throw new Error("model tanpa telekung/rok");
  const kain = toPhysical(tel.material as THREE.Material);
  tel.material = kain;
  const kainRok = kain.clone(); // rok boleh bermotif berbeda dari telekung
  rok.material = kainRok;
  const renda = mesh("mukena_renda");
  let trim: THREE.MeshPhysicalMaterial | null = null;
  if (renda) {
    trim = toPhysical(renda.material as THREE.Material);
    trim.sheen = 0.3;
    trim.sheenRoughness = 0.8;
    renda.material = trim;
  }
  const garis = mesh("mukena_garis");
  const tali = mesh("mukena_tali");

  let bordir: THREE.Group | null = null;
  let bordirPromise: Promise<THREE.Group> | null = null;
  const loadBordir = () => {
    bordirPromise ??= loadGLB(`/models/pose-${pose}-bordir.glb`).then((g) => {
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const m = toPhysical(o.material as THREE.Material);
          m.alphaTest = 0.5;
          m.transparent = false;
          m.side = THREE.DoubleSide;
          m.sheen = 0.3;
          m.sheenRoughness = 0.8;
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

  // wadah: manekin lama (`model`) dan model wanita bergantian tampil di dalamnya
  const holder = new THREE.Group();
  holder.add(model);
  const own = new Map<string, Promise<THREE.Group>>();
  const showOnly = (shown: THREE.Object3D) => holder.children.forEach((c) => (c.visible = c === shown));

  let latest = 0;
  const setVariant = async (id: string) => {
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
        mat.roughness = 1; // peta roughness menyimpan nilai sebenarnya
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

/** Renderer + pencahayaan studio tiga titik, dipakai hero dan gambar katalog (latar tembus pandang). */
export function createStudio(renderer: THREE.WebGLRenderer, shadowSize = 2048, opts: { floor?: boolean } = {}) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const env = createStudioEnvironment(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff0e0, 1.9);
  key.position.set(-2.8, 3.6, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xe4ecff, 0.45);
  fill.position.set(3.2, 1.8, 3);
  const rim = new THREE.DirectionalLight(0xffffff, 1.2);
  rim.position.set(2.4, 3.4, -3.2);
  const hemi = new THREE.HemisphereLight(0xfaf3ea, 0xc9bcab, 0.35);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 64), new THREE.ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(key, fill, rim, hemi);
  if (opts.floor !== false) scene.add(floor); // taman punya tanahnya sendiri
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
