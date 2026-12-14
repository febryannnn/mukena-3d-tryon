import * as THREE from "three";
import { loadGLB, prepareMeshes } from "./loadModel";
import {
  DEFAULT_MOTIF, findShape, productId, shapeMaskPath, splitProduct, texturePath,
  type Part, type Shape,
} from "./motifs";
import { createStudioEnvironment, finishFabric, toPhysical } from "./stage";
import { modelPath, MANNEQUIN_SKIN, TRIM_SHEEN, TRIM_TINTS, STUDIO_LIGHTS } from "./config";

// memuat model mukena (public/models) dan memasang motif aslinya; dipakai butik, halaman produk,
// dan pembuat gambar katalog.
//
// Bentuk (sekaligus pose) dan motif dipisah: lembar kainnya polos dan memakai pola datar yang sama
// untuk semua bentuk, jadi motif mana pun bisa ditampilkan dalam pose mana pun tanpa tekstur tambahan.
// Yang khas per bentuk hanya topeng alfa tepi bergelombang dan ukuran kain roknya.
// Aksesori khas satu produk (rumbai, pouch, manset, lis depan, kancing) hanya tampil pada motif pemiliknya.
// Daftar motif, warna, dan bentuk ada di lib/motifs.config.json.

export type Mukena = {
  group: THREE.Group;
  /** pasang satu produk ("<motif>-<warna>") dalam satu bentuk; panggilan terbaru yang menang */
  setVariant: (id: string, shape?: string) => Promise<void>;
  dispose: () => void;
};

// tekstur dipakai bersama semua salinan model (butik memuat lima sekaligus): diunduh dan diunggah ke GPU sekali.
// Pengulangan kain rok berbeda tiap bentuk, jadi salinannya dibuat per ukuran; salinan berbagi sumber gambar
// yang sama, sehingga tidak menambah beban GPU.
const texLoader = new THREE.TextureLoader();
const sources = new Map<string, Promise<THREE.Texture>>();
const textures = new Map<string, Promise<THREE.Texture>>();

function source(src: string) {
  let t = sources.get(src);
  if (!t) {
    t = texLoader.loadAsync(src);
    t.catch(() => sources.delete(src));
    sources.set(src, t);
  }
  return t;
}

function texture(src: string, anisotropy: number, repeat: [number, number] | null, data = false) {
  const key = `${src}|${repeat ? repeat.join(",") : ""}|${data}`;
  let t = textures.get(key);
  if (!t) {
    t = source(src).then((base) => {
      const tex = base.clone();
      tex.flipY = false; // tekstur glTF tidak dibalik secara vertikal
      tex.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = anisotropy;
      if (repeat) tex.repeat.set(...repeat);
      tex.needsUpdate = true;
      return tex;
    });
    t.catch(() => textures.delete(key));
    textures.set(key, t);
  }
  return t;
}

/** satu model bentuk: bahan disalin supaya tiap salinan bisa berbeda motif dan warna */
type Dressed = {
  group: THREE.Group;
  shape: Shape;
  fabric: { material: THREE.MeshPhysicalMaterial; part: Part; size: [number, number] | null }[];
  trim: { material: THREE.MeshPhysicalMaterial; tint: { from: "ground" | "accent"; k: number } }[];
  /** mesh aksesori yang hanya tampil pada motif pemilik bentuk ini */
  accessories: THREE.Object3D[];
};

// GLTFLoader membuang titik dan spasi dari nama mesh ("Cube.001" menjadi "Cube001"),
// jadi nama di berkas data dibandingkan dalam bentuk yang sama
const meshKey = (name: string) => name.replace(/[.\s]/g, "");

function dress(group: THREE.Group, shape: Shape): Dressed {
  const fabric: Dressed["fabric"] = [];
  const trim: Dressed["trim"] = [];
  const accessories: THREE.Object3D[] = [];
  const only = new Set((shape.only ?? []).map(meshKey));
  const seen = new Map<THREE.Material, THREE.MeshPhysicalMaterial>();

  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (only.has(meshKey(o.name))) accessories.push(o);
    const src = o.material as THREE.Material;
    let m = seen.get(src);
    if (!m) {
      // bahan asli dipakai bersama semua salinan model; disalin dulu sebelum diubah
      m = toPhysical(src);
      seen.set(src, m);
      const part = shape.fabric[m.name];
      if (part) {
        m.map = null;
        if (m.name === "mat_kain" && shape.cut) {
          m.transparent = false;
          m.alphaTest = 0.5;
          m.side = THREE.DoubleSide;
          m.depthWrite = true;
        }
        fabric.push({ material: m, part: part[0], size: part[1] });
      } else if (m.name in TRIM_TINTS) {
        m.sheen = TRIM_SHEEN.sheen;
        m.sheenRoughness = TRIM_SHEEN.sheenRoughness;
        m.map = null;
        trim.push({ material: m, tint: TRIM_TINTS[m.name] });
      } else if (m.name === "mat_kulit") {
        m.roughness = MANNEQUIN_SKIN.roughness;
        m.sheen = MANNEQUIN_SKIN.sheen;
        m.sheenRoughness = MANNEQUIN_SKIN.sheenRoughness;
        m.sheenColor.set(MANNEQUIN_SKIN.sheenColor);
      }
      m.needsUpdate = true;
    }
    o.material = m;
  });
  return { group, shape, fabric, trim, accessories };
}

export async function loadMukena(opts: { anisotropy: number; onProgress?: (r: number) => void }): Promise<Mukena> {
  // wadah: model tiap bentuk dimuat saat pertama diminta, lalu bergantian ditampilkan di dalamnya
  const holder = new THREE.Group();
  const loaded = new Map<string, Promise<Dressed>>();
  let first = true;
  let latest = 0;

  const model = (shape: Shape) => {
    let p = loaded.get(shape.id);
    if (!p) {
      const progress = first ? opts.onProgress : undefined;
      first = false;
      p = Promise.all([
        loadGLB(modelPath(shape.model), progress),
        shape.cut ? texture(shapeMaskPath(shape.id), 1, null, true) : null,
      ]).then(([g, mask]) => {
        prepareMeshes(g);
        const d = dress(g, shape);
        // topeng tepi sama untuk semua motif dan warna, jadi cukup dipasang sekali
        if (mask) for (const f of d.fabric) if (f.material.name === "mat_kain") f.material.alphaMap = mask;
        g.visible = false;
        holder.add(g);
        return d;
      });
      p.catch(() => loaded.delete(shape.id));
      loaded.set(shape.id, p);
    }
    return p;
  };

  const setVariant = async (id: string, shapeId?: string) => {
    const found = splitProduct(id) ?? splitProduct(productId(DEFAULT_MOTIF.id, DEFAULT_MOTIF.colours[0].id));
    if (!found) throw new Error(`produk tidak dikenal: ${id}`);
    const { motif, colour } = found;
    const shape = findShape(shapeId ?? motif.shape) ?? findShape(motif.shape)!;
    const turn = ++latest;

    const dressed = await model(shape);
    // satu ubin motif = motif_m meter; lembar rok berisi 2 x 2 ubin, jadi pengulangannya dihitung dari situ
    const sheet = 2 * motif.motif_m;
    const part = (f: Dressed["fabric"][number]): [Part, [number, number] | null] => [
      f.part === "kain" && !motif.kain ? "rok" : f.part,
      f.size ? [f.size[0] / sheet, f.size[1] / sheet] : null,
    ];
    const maps = await Promise.all(
      dressed.fabric.map((f) => {
        const [p, repeat] = part(f);
        return texture(texturePath(productId(motif.id, colour.id), p), opts.anisotropy, repeat);
      }),
    );
    if (turn !== latest) return;

    dressed.fabric.forEach((f, i) => {
      f.material.map = maps[i];
      finishFabric(f.material, motif.rough, colour.accent);
    });
    const base = { ground: new THREE.Color(colour.ground), accent: new THREE.Color(colour.accent) };
    for (const t of dressed.trim) {
      t.material.color.copy(base[t.tint.from]).multiplyScalar(t.tint.k);
      t.material.sheenColor.copy(t.material.color);
      t.material.needsUpdate = true;
    }
    // aksesori khas satu produk hanya tampil pada motif pemiliknya
    const owns = motif.shape === shape.id;
    for (const a of dressed.accessories) a.visible = owns;
    for (const c of holder.children) c.visible = c === dressed.group;
  };

  return {
    group: holder,
    setVariant,
    dispose: () => {
      latest++;
      // geometri dan tekstur dipakai bersama (lib/loadModel.ts); yang dibuang hanya bahan salinan ini
      holder.traverse((o) => {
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
  scene.environmentIntensity = STUDIO_LIGHTS.environmentIntensity;

  // lampu key (memberi bayangan), fill, rim, hemisphere
  const key = new THREE.DirectionalLight(STUDIO_LIGHTS.key.color, STUDIO_LIGHTS.key.intensity);
  key.position.set(...STUDIO_LIGHTS.key.position);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  const { bias, normalBias, ...bounds } = STUDIO_LIGHTS.keyShadow;
  Object.assign(key.shadow.camera, bounds);
  key.shadow.bias = bias;
  key.shadow.normalBias = normalBias;
  const fill = new THREE.DirectionalLight(STUDIO_LIGHTS.fill.color, STUDIO_LIGHTS.fill.intensity);
  fill.position.set(...STUDIO_LIGHTS.fill.position);
  const rim = new THREE.DirectionalLight(STUDIO_LIGHTS.rim.color, STUDIO_LIGHTS.rim.intensity);
  rim.position.set(...STUDIO_LIGHTS.rim.position);
  const hemi = new THREE.HemisphereLight(STUDIO_LIGHTS.hemi.sky, STUDIO_LIGHTS.hemi.ground, STUDIO_LIGHTS.hemi.intensity);

  // lantai tak terlihat yang hanya menampilkan bayangan
  const floor = new THREE.Mesh(new THREE.CircleGeometry(STUDIO_LIGHTS.floor.radius, 64), new THREE.ShadowMaterial({ opacity: STUDIO_LIGHTS.floor.shadowOpacity }));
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
