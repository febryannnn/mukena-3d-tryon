import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { GroundedSkybox } from "three/examples/jsm/objects/GroundedSkybox.js";
import { envModel, envParts } from "./envAssets";
import { buildMosque } from "./mosque";

// Taman untuk hero di Home. Latar: foto 360° "Symmetrical Garden 02" (Poly Haven, CC0) yang diproyeksikan ke
// kubah berlantai (GroundedSkybox), jadi manekin benar-benar berdiri di rumput foto. Cahaya mukena juga dari foto itu.
// Di sekitar kaki manekin ditanam rumput, bunga, pakis, dan batu 3D asli supaya ada kedalaman dan bayangan.

const HDR = "/textures/garden_2k.hdr";
// putar foto supaya matahari datang dari depan-kiri manekin (kain dan tanaman tersinari, bukan siluet)
const TURN = -1.494;
// arah matahari di foto (u ≈ 0,6; tinggi ≈ 67°), sudah diputar TURN
const SUN = new THREE.Vector3(-0.195, 0.92, 0.338).normalize();

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Plant = { name: string; count: number; inner: number; outer: number; scale: [number, number]; front?: boolean; skip?: RegExp };
// "front": hanya di sisi kamera dan samping (tidak menutupi pergola di belakang)
const PLANTS: Plant[] = [
  // rumpun "tall" berbulir gelap tampak seperti batang hitam dari jauh, jadi tidak dipakai
  { name: "grass_medium_01", count: 560, inner: 0.42, outer: 4.2, scale: [0.8, 1.35], skip: /tall|tiny/ },
  { name: "celandine_01", count: 110, inner: 0.6, outer: 3.6, scale: [0.8, 1.2] },
  { name: "fern_02", count: 9, inner: 1.6, outer: 3.6, scale: [0.9, 1.3], front: true },
  { name: "shrub_04", count: 8, inner: 1.8, outer: 4, scale: [1.2, 1.8], front: true },
];

export function createGarden(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const group = new THREE.Group();
  scene.add(group);
  const owned: { dispose: () => void }[] = [];
  let disposed = false;

  // bayangan manekin dan tanaman jatuh ke rumput foto
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(4.5, 64), new THREE.ShadowMaterial({ opacity: 0.32 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.002;
  catcher.receiveShadow = true;
  group.add(catcher);
  owned.push(catcher.geometry, catcher.material);

  // lampu utama studio dijadikan matahari foto
  const sun = scene.children.find((o): o is THREE.DirectionalLight => o instanceof THREE.DirectionalLight && o.castShadow);
  if (sun) {
    sun.position.copy(SUN).multiplyScalar(7);
    sun.color.set("#ffeccc"); // matahari pagi yang hangat
    sun.intensity = 2.5;
    Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  for (const o of scene.children) if (o instanceof THREE.DirectionalLight && o !== sun) o.intensity *= 0.6;
  // pantulan langit dan rumput: sisi yang tidak kena matahari tetap terang, tidak suram
  for (const o of scene.children) {
    if (o instanceof THREE.HemisphereLight) {
      o.color.set("#eaf4ff");
      o.groundColor.set("#9fb46a");
      o.intensity = 0.8;
    }
  }

  // masjid di ujung taman; kabut tipis kebiruan membuatnya menyatu dengan jarak di foto
  scene.fog = new THREE.Fog("#cddbe6", 25, 175);
  const mosque = buildMosque();
  const site = new THREE.Group(); // masjid beserta semak di kakinya
  site.add(mosque.group);
  group.add(site);
  // layar lebar: sedikit ke kiri manekin (di antara kartu teks dan kepala); ponsel: tepat di belakangnya
  const fit = (wide: boolean) => {
    site.position.set(wide ? -9 : 0, -0.15, -70);
    site.scale.setScalar(wide ? 0.9 : 0.62);
  };
  fit(true);
  owned.push(mosque);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const ready = new HDRLoader().loadAsync(HDR).then((hdr) => {
    if (disposed) return hdr.dispose();
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const env = pmrem.fromEquirectangular(hdr).texture;
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    renderer.toneMappingExposure = 0.98;
    scene.environmentRotation.y = TURN;
    // pusat foto di dekat kamera (z = 3,5): proyeksi paling benar dari sana, pergola tetap di kejauhan
    const sky = new GroundedSkybox(hdr, 1.6, 120);
    sky.position.set(0, 1.6 - 0.01, 3.5);
    sky.rotation.y = TURN;
    (sky.material as THREE.MeshBasicMaterial).fog = false;
    // foto aslinya mendung tipis: dicerahkan dan dihangatkan sedikit seperti siang yang cerah
    (sky.material as THREE.MeshBasicMaterial).color.setRGB(1.32, 1.27, 1.12);
    group.add(sky);
    owned.push(hdr, env, sky.geometry, sky.material as THREE.Material);
  });

  // tanaman dimuat setelah foto, satu jenis demi satu, supaya mukena tampil lebih dulu
  const rnd = seeded(17);
  const m = new THREE.Object3D();
  const plants = ready.then(async () => {
    for (const plant of PLANTS) {
      const parts = (await envParts(plant.name)).filter((p) => !plant.skip?.test(p.name));
      if (disposed) return;
      const per = Math.ceil(plant.count / parts.length);
      for (const part of parts) {
        // daun asli gelap: warnanya dinaikkan dan diberi sedikit cahaya sendiri seperti tembus matahari
        const leaf = (part.material as THREE.MeshStandardMaterial).clone();
        leaf.color.setRGB(2.2, 2.3, 1.6);
        leaf.emissive.set("#ffffff");
        leaf.emissiveMap = leaf.map;
        leaf.emissiveIntensity = 0.22;
        owned.push(leaf);
        const mesh = new THREE.InstancedMesh(part.geometry, leaf, per);
        for (let i = 0; i < per; i++) {
          let a = rnd() * Math.PI * 2;
          if (plant.front) a = Math.PI * (0.05 + rnd() * 0.9) * (rnd() < 0.5 ? 1 : -1) + Math.PI / 2; // dari samping ke depan
          const r = plant.inner + (plant.outer - plant.inner) * Math.pow(rnd(), 1.6);
          m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          m.rotation.set(0, rnd() * Math.PI * 2, 0);
          m.scale.setScalar(plant.scale[0] + rnd() * (plant.scale[1] - plant.scale[0]));
          m.updateMatrix();
          mesh.setMatrixAt(i, m.matrix);
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
        owned.push(part.geometry);
      }
    }
    // semak di kaki masjid supaya alasnya menyatu dengan rumput
    const hedge = await envParts("shrub_04");
    if (disposed) return;
    for (const part of hedge) {
      const row = new THREE.InstancedMesh(part.geometry, part.material, 16);
      for (let i = 0; i < 16; i++) {
        const x = -17 + i * 1.8 + (i > 7 ? 7 : 0); // celah di depan gerbang
        m.position.set(x, 0, 6.5 + rnd() * 0.8);
        m.rotation.set(0, (rnd() - 0.5) * 0.5, 0);
        m.scale.setScalar(4 + rnd() * 1.5);
        m.updateMatrix();
        row.setMatrixAt(i, m.matrix);
      }
      site.add(row);
      owned.push(part.geometry);
    }
    // dua batu berlumut di belakang kiri dan kanan
    for (const [x, z, s, ry] of [[-2.6, -2.2, 0.55, 0.6], [2.9, -2.8, 0.75, 2.1]] as const) {
      const rock = await envModel("boulder_01");
      if (disposed) return;
      rock.position.set(x, -0.04, z);
      rock.scale.setScalar(s);
      rock.rotation.y = ry;
      group.add(rock);
    }
  });
  plants.catch((err) => console.warn("[taman] tanaman gagal dimuat", err));

  return {
    ready,
    fit,
    dispose: () => {
      disposed = true;
      scene.remove(group);
      scene.fog = null;
      owned.forEach((d) => d.dispose());
    },
  };
}
