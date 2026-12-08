import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Memuat GLB dari /public/models. Tiap berkas diurai sekali; pemanggil mendapat salinan yang berbagi
// geometri (beberapa manekin di butik memakai model yang sama). Geometri salinan JANGAN di-dispose.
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
