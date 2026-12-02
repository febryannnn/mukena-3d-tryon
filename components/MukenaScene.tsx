"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createPlaceholderModel } from "@/lib/placeholder";
import { loadGLB } from "@/lib/loadModel";

// Warna dan motif kain: tiap id punya gambar di /public/textures/<id>.png
// (dibuat oleh scripts/make_variants.py). Yang diganti hanya tekstur material "mat_kain".
const VARIANTS = [
  { id: "kain-abu", label: "Abu", swatch: "#b9bbc6" },
  { id: "hijau", label: "Hijau", swatch: "#1a6b73" },
  { id: "navy", label: "Navy", swatch: "#29386b" },
  { id: "maroon", label: "Maroon", swatch: "#732433" },
  { id: "krem", label: "Krem", swatch: "#ede3cc" },
  { id: "floral-pink", label: "Bunga pink", swatch: "radial-gradient(circle at 35% 35%, #d9709f 0 22%, #f5e6ee 24%)" },
  { id: "floral-ungu", label: "Bunga ungu", swatch: "radial-gradient(circle at 35% 35%, #9d8ad1 0 22%, #f7f5fa 24%)" },
] as const;

export default function MukenaScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState<string>(VARIANTS[0].id);
  const applyRef = useRef<((id: string) => void) | null>(null);
  const currentRef = useRef<string>(VARIANTS[0].id);

  // Pilihan baru: simpan, lalu terapkan ke model bila sudah dimuat.
  useEffect(() => {
    currentRef.current = variant;
    applyRef.current?.(variant);
  }, [variant]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ec);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 1.2, 3.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    // Pencahayaan dasar (preset siang/indoor/studio menyusul minggu 2)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8aea0, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(3, 5, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(2, 64),
      new THREE.MeshStandardMaterial({ color: 0xe2dcd2, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Model final dimuat dari .glb; placeholder dipakai jika gagal.
    let disposed = false;
    const texLoader = new THREE.TextureLoader();
    const textures = new Map<string, THREE.Texture>();
    const kain: THREE.MeshStandardMaterial[] = [];
    applyRef.current = (id) => {
      let tex = textures.get(id);
      if (!tex) {
        tex = texLoader.load(`/textures/${id}.png`, () => {
          for (const m of kain) m.needsUpdate = true;
        });
        tex.flipY = false; // tekstur glTF tidak dibalik secara vertikal
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        textures.set(id, tex);
      }
      for (const m of kain) {
        m.map = tex;
        m.needsUpdate = true;
      }
    };
    loadGLB("/models/mukena.glb")
      .then((model) => {
        if (disposed) return;
        model.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              // telekung dan rok berbagi satu material, jadi didaftarkan sekali
              if (m.name === "mat_kain" && !kain.includes(m)) kain.push(m as THREE.MeshStandardMaterial);
            }
          }
        });
        scene.add(model);
        applyRef.current?.(currentRef.current);
        console.log("[mukena] nodes:", model.children.map((c) => c.name));
      })
      .catch((err) => {
        console.warn("[mukena] gagal memuat .glb, pakai placeholder", err);
        if (!disposed) scene.add(createPlaceholderModel());
      });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    controls.enableDamping = true;
    controls.minDistance = 1.5;
    controls.maxDistance = 6;
    controls.maxPolarAngle = Math.PI / 2 - 0.05; // kamera tidak tembus lantai
    controls.update();

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      applyRef.current = null;
      textures.forEach((t) => t.dispose());
      ro.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div
        role="group"
        aria-label="Pilih warna dan motif kain"
        className="absolute bottom-3 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap justify-center gap-2 rounded-2xl bg-white/85 p-2 shadow-md backdrop-blur"
      >
        {VARIANTS.map((v) => (
          <button
            key={v.id}
            type="button"
            title={v.label}
            aria-label={v.label}
            aria-pressed={variant === v.id}
            onClick={() => setVariant(v.id)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-zinc-800 transition ${
              variant === v.id ? "border-zinc-900 bg-white" : "border-zinc-200 hover:border-zinc-400"
            }`}
          >
            <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: v.swatch }} />
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}
