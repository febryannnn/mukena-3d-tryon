import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// memuat GLB dari /public/models; tiap berkas diurai sekali, pemanggil mendapat salinan yang berbagi geometri
// (beberapa manekin di butik memakai model yang sama), jadi geometri salinan jangan di-dispose
const cache = new Map<string, Promise<THREE.Group>>();

export function loadGLB(url: string, onProgress?: (ratio: number) => void) {
  let p = cache.get(url);
  if (!p) {
    p = new Promise<THREE.Group>((resolve, reject) => {
      new GLTFLoader().load(
        url,
        (gltf) => resolve(gltf.scene),
        (e) => e.total && onProgress?.(e.loaded / e.total),
        reject,
      );
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  } else onProgress?.(1);
  return p.then((g) => g.clone(true));
}

// semua mesh memberi dan menerima bayangan; bahan transparan (daun, renda, bulu mata) diganti potong-alfa
// supaya urutan gambarnya selalu benar
export function prepareMeshes(group: THREE.Object3D) {
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    o.receiveShadow = true;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.transparent) {
        m.transparent = false;
        m.alphaTest = 0.5;
        m.depthWrite = true;
        m.needsUpdate = true;
      }
    }
  });
}
