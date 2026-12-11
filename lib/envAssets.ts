import * as THREE from "three";
import { loadGLB, prepareMeshes } from "./loadModel";

// folder aset Poly Haven (CC0) yang sudah diringankan oleh scripts/prep_polyhaven.py
const ENV_MODEL_DIR = "/models/env";

// tiap berkas hanya diunduh sekali; pemakai mendapat salinan yang berbagi geometri dan bahan
const cache = new Map<string, Promise<THREE.Group>>();

function source(name: string) {
  let p = cache.get(name);
  if (!p) {
    p = loadGLB(`${ENV_MODEL_DIR}/${name}.glb`).then((g) => {
      prepareMeshes(g);
      return g;
    });
    cache.set(name, p);
  }
  return p;
}

// salinan aset dengan alas di y = 0 dan titik tengah di sumbu x/z, siap diberi posisi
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

// tiap bagian aset sebagai geometri dalam koordinat dunia, untuk ditanam berulang dengan InstancedMesh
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
