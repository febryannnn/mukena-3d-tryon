"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createPlaceholderModel } from "@/lib/placeholder";
import { loadGLB } from "@/lib/loadModel";

// Pilihan kain dibaca dari /textures/variants.json dan pilihan pose dari /models/poses.json
// (keduanya dibuat oleh scripts/make_variants.py). Tiap pose = satu GLB (+ GLB renda/bordir terpisah).
// Tiap pilihan kain mengatur: tekstur telekung dan rok ("{pose}" diganti id pose), kekasaran kain,
// warna dan tampil/tidaknya renda, garis hem, tali kerudung, serta renda/bordir lebar.
type Part = { src: string; tile: number | null };
type Variant = {
  id: string;
  label: string;
  swatch: string;
  kain: Part;
  rok: Part;
  rough: number;
  trim: { color: string; renda: boolean; garis: boolean; tali: boolean };
  bordir: { color: string; tex?: string | null } | null;
};
type Config = { tex_w_m: number; tex_h_m: number; default: string; variants: Variant[] };
type Pose = { id: string; label: string; model: string; bordir: string };
type PoseConfig = { default: string; poses: Pose[] };
type PoseParts = {
  group: THREE.Group;
  kain?: THREE.MeshStandardMaterial;
  rok?: THREE.MeshStandardMaterial;
  trim?: THREE.MeshStandardMaterial;
  renda?: THREE.Object3D;
  garis?: THREE.Object3D;
  tali?: THREE.Object3D;
  bordir?: THREE.Group;
  bordirLoading?: boolean;
};

export default function MukenaScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [poses, setPoses] = useState<PoseConfig | null>(null);
  const [variant, setVariant] = useState<string | null>(null);
  const [pose, setPose] = useState<string | null>(null);
  const [loadingPose, setLoadingPose] = useState<string | null>(null);
  const stateRef = useRef<{ config: Config | null; poses: PoseConfig | null; variant: string | null; pose: string | null }>({
    config: null,
    poses: null,
    variant: null,
    pose: null,
  });
  const applyRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/textures/variants.json").then((r) => r.json() as Promise<Config>),
      fetch("/models/poses.json").then((r) => r.json() as Promise<PoseConfig>),
    ])
      .then(([c, p]) => {
        if (!alive) return;
        setConfig(c);
        setVariant(c.default);
        setPoses(p);
        setPose(p.default);
      })
      .catch((err) => console.warn("[mukena] daftar kain/pose tidak termuat", err));
    return () => {
      alive = false;
    };
  }, []);

  // Pilihan berubah: simpan, lalu terapkan ke adegan.
  useEffect(() => {
    stateRef.current = { config, poses, variant, pose };
    applyRef.current?.();
  }, [config, poses, variant, pose]);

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

    let disposed = false;
    let placeholder: THREE.Group | null = null;
    const texLoader = new THREE.TextureLoader();
    const textures = new Map<string, THREE.Texture>();
    const loaded = new Map<string, PoseParts>();
    const loading = new Set<string>();

    const texture = (p: Part, cfg: Config, poseId: string) => {
      const src = p.src.replace("{pose}", poseId);
      const key = `${src}|${p.tile ?? "full"}`;
      let tex = textures.get(key);
      if (!tex) {
        tex = texLoader.load(src);
        tex.flipY = false; // tekstur glTF tidak dibalik secara vertikal
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        // UV kain dalam satuan "satu tekstur penuh"; ubin kecil diulang sesuai ukurannya (meter)
        if (p.tile) tex.repeat.set(cfg.tex_w_m / p.tile, cfg.tex_h_m / p.tile);
        textures.set(key, tex);
      }
      return tex;
    };

    const loadPose = (ps: Pose) => {
      loading.add(ps.id);
      setLoadingPose(ps.id);
      loadGLB(ps.model)
        .then((model) => {
          if (disposed) return;
          model.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          const parts: PoseParts = { group: model };
          const tel = model.getObjectByName("mukena_telekung") as THREE.Mesh | undefined;
          const rok = model.getObjectByName("mukena_rok") as THREE.Mesh | undefined;
          const renda = model.getObjectByName("mukena_renda") as THREE.Mesh | undefined;
          if (tel && rok) {
            // telekung dan rok berbagi mat_kain di GLB; rok diberi salinan agar motifnya bisa berbeda
            parts.kain = tel.material as THREE.MeshStandardMaterial;
            parts.rok = parts.kain.clone();
            rok.material = parts.rok;
          }
          parts.trim = renda?.material as THREE.MeshStandardMaterial | undefined;
          parts.renda = renda;
          parts.garis = model.getObjectByName("mukena_garis");
          parts.tali = model.getObjectByName("mukena_tali");
          loaded.set(ps.id, parts);
          scene.add(model);
          if (placeholder) {
            scene.remove(placeholder);
            placeholder = null;
          }
          console.log(`[mukena] pose ${ps.id}:`, model.children.map((c) => c.name));
        })
        .catch((err) => {
          console.warn(`[mukena] pose ${ps.id} gagal dimuat`, err);
          if (!disposed && loaded.size === 0 && !placeholder) {
            placeholder = createPlaceholderModel();
            scene.add(placeholder);
          }
        })
        .finally(() => {
          loading.delete(ps.id);
          if (!disposed) {
            setLoadingPose(null);
            apply();
          }
        });
    };

    const applyBordir = (parts: PoseParts, ps: Pose, v: Variant, cfg: Config) => {
      if (v.bordir && !parts.bordir && !parts.bordirLoading) {
        parts.bordirLoading = true;
        loadGLB(ps.bordir)
          .then((g) => {
            if (disposed) return;
            g.traverse((o) => {
              if (o instanceof THREE.Mesh) {
                const m = o.material as THREE.MeshStandardMaterial;
                m.alphaTest = 0.5; // lubang renda tegas
                m.transparent = false;
                m.side = THREE.DoubleSide;
                o.castShadow = true;
              }
            });
            parts.bordir = g;
            parts.group.add(g);
            apply();
          })
          .catch((err) => console.warn("[mukena] renda/bordir tidak termuat", err));
      }
      if (!parts.bordir) return;
      parts.bordir.visible = !!v.bordir;
      if (!v.bordir) return;
      const { color, tex } = v.bordir;
      parts.bordir.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const m = o.material as THREE.MeshStandardMaterial;
        // tekstur bawaan file (bordir berlubang) disimpan agar bisa dipakai lagi
        if (m.userData.origMap === undefined) m.userData.origMap = m.map;
        m.map = tex ? texture({ src: tex, tile: null }, cfg, ps.id) : m.userData.origMap;
        m.color.set(color);
        m.needsUpdate = true;
      });
    };

    const apply = () => {
      const { config: cfg, poses: pcfg, variant: vid, pose: pid } = stateRef.current;
      const ps = pcfg?.poses.find((x) => x.id === pid);
      if (!cfg || !ps) return;
      if (!loaded.has(ps.id) && !loading.has(ps.id)) loadPose(ps);
      for (const [id, parts] of loaded) parts.group.visible = id === ps.id;
      const parts = loaded.get(ps.id);
      const v = cfg.variants.find((x) => x.id === vid);
      if (!parts || !v || !parts.kain || !parts.rok) return;
      for (const [mat, p] of [
        [parts.kain, v.kain],
        [parts.rok, v.rok],
      ] as const) {
        mat.map = texture(p, cfg, ps.id);
        mat.roughness = v.rough;
        mat.needsUpdate = true;
      }
      parts.trim?.color.set(v.trim.color);
      if (parts.renda) parts.renda.visible = v.trim.renda;
      if (parts.garis) parts.garis.visible = v.trim.garis;
      if (parts.tali) parts.tali.visible = v.trim.tali;
      applyBordir(parts, ps, v, cfg);
    };
    applyRef.current = apply;
    apply();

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

  const chip = (active: boolean) =>
    `flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-zinc-800 transition ${
      active ? "border-zinc-900 bg-white" : "border-zinc-200 hover:border-zinc-400"
    }`;

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      {(config || poses) && (
        <div className="absolute bottom-3 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-col gap-2 rounded-2xl bg-white/85 p-2 shadow-md backdrop-blur">
          {poses && poses.poses.length > 1 && (
            <div role="group" aria-label="Pilih pose" className="flex flex-wrap items-center justify-center gap-2">
              <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Pose</span>
              {poses.poses.map((p) => (
                <button key={p.id} type="button" aria-pressed={pose === p.id} onClick={() => setPose(p.id)} className={chip(pose === p.id)}>
                  {p.label}
                  {loadingPose === p.id && <span className="text-zinc-400">memuat…</span>}
                </button>
              ))}
            </div>
          )}
          {config && (
            <div role="group" aria-label="Pilih warna dan motif kain" className="flex flex-wrap items-center justify-center gap-2">
              <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Kain</span>
              {config.variants.map((v) => (
                <button key={v.id} type="button" title={v.label} aria-pressed={variant === v.id} onClick={() => setVariant(v.id)} className={chip(variant === v.id)}>
                  <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: v.swatch }} />
                  {v.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
