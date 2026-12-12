import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// gabungkan mesh diam yang bahan dan pengaturan bayangannya sama menjadi satu mesh (satu draw call), tampilan tetap sama
// mesh transparan dilewati supaya urutan gambarnya tidak berubah; mesh asli dilepas dan geometrinya dibuang
// hasil: geometri gabungan, untuk di-dispose oleh pemanggil
export function mergeStatic(meshes: THREE.Mesh[], into: THREE.Object3D) {
  into.updateMatrixWorld(true);
  const toLocal = into.matrixWorld.clone().invert();
  const groups = new Map<string, THREE.Mesh[]>();
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    if (Array.isArray(m.material) || mat.transparent) continue;
    const key = `${mat.uuid}|${m.castShadow}|${m.receiveShadow}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  const merged: THREE.BufferGeometry[] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    // posisi dunia dimasukkan ke geometri; semua dibuat non-indexed supaya atributnya seragam
    const geos = list.map((m) => (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, m.matrixWorld)));
    const geo = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const out = new THREE.Mesh(geo, list[0].material);
    out.castShadow = list[0].castShadow;
    out.receiveShadow = list[0].receiveShadow;
    into.add(out);
    for (const m of list) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    merged.push(geo);
  }
  return merged;
}
