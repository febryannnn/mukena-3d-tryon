"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadMukena, type Mukena } from "@/lib/mukena";
import { buildSet, createStudioEnvironment, lookOf, type SetId } from "@/lib/stage";

// Penampil 3D produk: model di panggung photoshoot (lib/stage.ts), bisa diputar dan di-zoom.
export default function MukenaScene({ variant, setId, perabot }: { variant: string; setId: SetId; perabot: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ variant, setId, perabot });
  const applyRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    stateRef.current = { variant, setId, perabot };
    applyRef.current?.();
  }, [variant, setId, perabot]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      console.warn("[penampil] WebGL tidak tersedia", err);
      queueMicrotask(() => setStatus("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6f6d69);
    const env = createStudioEnvironment(renderer);
    scene.environment = env;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0.4, 1.25, 4.0);

    const key = new THREE.DirectionalLight();
    key.position.set(-2.8, 3.6, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -1.5, near: 1, far: 14 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const fill = new THREE.DirectionalLight();
    fill.position.set(3.2, 1.8, 3);
    const rim = new THREE.DirectionalLight();
    rim.position.set(2.4, 3.4, -3.2);
    const hemi = new THREE.HemisphereLight();
    const pool = new THREE.SpotLight(0xffd9ae, 0, 0, 0.55, 1, 1.6);
    pool.position.set(-3.4, 2.6, 3.4);
    pool.target.position.set(-0.6, 1.4, -2.7);
    scene.add(key, fill, rim, hemi, pool, pool.target);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.92, 0);
    controls.enableDamping = true;
    controls.minDistance = 1.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.05; // kamera tidak tembus lantai

    let stage: ReturnType<typeof buildSet> | null = null;
    let stageId: SetId | null = null;
    let mukena: Mukena | null = null;
    let disposed = false;
    const apply = () => {
      const { variant: v, setId: id, perabot: pb } = stateRef.current;
      if (stageId !== id) {
        if (stage) {
          scene.remove(stage.group);
          stage.dispose();
        }
        stage = buildSet(id);
        stageId = id;
        scene.add(stage.group);
        const look = lookOf(id);
        (scene.background as THREE.Color).setHex(look.background);
        renderer.toneMappingExposure = look.exposure;
        scene.environmentIntensity = look.envIntensity;
        for (const [light, l] of [[key, look.key], [fill, look.fill], [rim, look.rim]] as const) {
          light.color.setHex(l.color);
          light.intensity = l.intensity;
        }
        hemi.color.setHex(look.hemi.sky);
        hemi.groundColor.setHex(look.hemi.ground);
        hemi.intensity = look.hemi.intensity;
        pool.intensity = look.pool?.intensity ?? 0;
        if (look.pool) pool.color.setHex(look.pool.color);
        controls.maxDistance = look.maxDistance;
        mount.parentElement?.style.setProperty("--vignette", String(look.vignette));
      }
      if (stage) stage.props.visible = pb;
      void mukena?.setVariant(v).catch((err) => console.warn("[penampil] kain gagal dimuat", err));
    };
    applyRef.current = apply;
    apply();

    loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy(), onProgress: (r) => !disposed && setProgress(r) })
      .then(async (m) => {
        await m.setVariant(stateRef.current.variant);
        if (disposed) return m.dispose();
        mukena = m;
        scene.add(m.group);
        setStatus("ready");
        apply();
      })
      .catch((err) => {
        console.warn("[penampil] model gagal dimuat", err);
        if (!disposed) setStatus("failed");
      });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 0.9 ? 38 : 32; // layar tegak: seluruh model tetap masuk
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    const frame = () => {
      controls.update();
      renderer.render(scene, camera);
    };
    const io = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null));
    io.observe(mount);

    return () => {
      disposed = true;
      applyRef.current = null;
      io.disconnect();
      ro.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      mukena?.dispose();
      (stage as ReturnType<typeof buildSet> | null)?.dispose();
      env.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <>
      <div ref={mountRef} className="viewer__mount" />
      <div aria-hidden className="viewer__vignette" />
      {status !== "ready" && (
        <p role="status" className="viewer__status">
          {status === "failed" ? "Tampilan 3D tidak bisa dimuat di perangkat ini." : `Memuat model 3D ${progress > 0 ? Math.round(progress * 100) + "%" : "…"}`}
        </p>
      )}
    </>
  );
}
