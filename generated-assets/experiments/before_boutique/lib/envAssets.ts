import * as THREE from "three";
import { loadGLB } from "./loadModel";

// Aset Poly Haven (CC0) yang sudah diringankan oleh scripts/prep_polyhaven.py → /public/models/env/<nama>.glb.
// Tiap berkas hanya diunduh sekali; pemakai mendapat salinan yang berbagi geometri dan bahan.

const cache = new Map<string, Promise<THREE.Group>>();

function source(name: string) {
  let p = cache.get(name);
  if (!p) {
    p = loadGLB(`/models/env/${name}.glb`).then((g) => {
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          // daun "BLEND" diganti potong-alfa: urutan gambar tetap benar saat ditanam ratusan kali
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (m.transparent) {
              m.transparent = false;
              m.alphaTest = 0.5;
              m.depthWrite = true;
            }
          }
        }
      });
      return g;
    });
    cache.set(name, p);
  }
  return p;
}

/** Salinan aset, alasnya di y = 0 dan titik tengahnya di sumbu x/z. */
export async function envModel(name: string) {
  const g = (await source(name)).clone(true);
  const box = new THREE.Box3().setFromObject(g);
  const center = box.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  g.position.set(-center.x, -box.min.y, -center.z);
  holder.add(g);
  holder.name = name;
  return holder;
}

/** Tiap bagian (varian) aset sebagai geometri dalam koordinat dunianya, untuk ditanam berulang dengan InstancedMesh. */
export async function envParts(name: string) {
  const g = await source(name);
  g.updateWorldMatrix(true, true);
  const parts: { name: string; geometry: THREE.BufferGeometry; material: THREE.Material; height: number }[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geometry = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    geometry.computeBoundingBox();
    const b = geometry.boundingBox!;
    geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    parts.push({ name: o.name, geometry, material: o.material as THREE.Material, height: b.max.y - b.min.y });
  });
  return parts;
}
