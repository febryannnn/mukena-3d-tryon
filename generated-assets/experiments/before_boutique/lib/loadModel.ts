import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Dipakai minggu 2 untuk memuat mannequin + mukena final dari /public/models.
export function loadGLB(url: string, onProgress?: (ratio: number) => void) {
  return new Promise<THREE.Group>((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => resolve(gltf.scene),
      (e) => e.total && onProgress?.(e.loaded / e.total),
      reject,
    );
  });
}
