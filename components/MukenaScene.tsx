"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { heightScale } from "@/lib/info.config";
import { loadMukena, type Mukena } from "@/lib/mukena";
import { buildSet, createStudioEnvironment, lookOf, type SetId } from "@/lib/stage";
import { PRODUCT_CAMERA, PRODUCT_CONTROLS, PRODUCT_INITIAL_BACKGROUND, PRODUCT_MAX_PIXEL_RATIO, PRODUCT_KEY_LIGHT_POSITION, PRODUCT_FILL_LIGHT_POSITION, PRODUCT_RIM_LIGHT_POSITION, PRODUCT_KEY_SHADOW, PRODUCT_POOL_LIGHT } from "@/lib/config";

// penampil 3D halaman produk: model di panggung photoshoot (lib/stage.ts), bisa diputar dan di-zoom
export default function MukenaScene({ variant, pose, setId, perabot, heightCm }: { variant: string; pose: string; setId: SetId; perabot: boolean; heightCm: number }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ variant, pose, setId, perabot, heightCm });
  const applyRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [progress, setProgress] = useState(0);

  // pilihan kain/set/perabot berubah: terapkan ke scene yang sudah ada
  useEffect(() => {
    stateRef.current = { variant, pose, setId, perabot, heightCm };
    applyRef.current?.();
  }, [variant, pose, setId, perabot, heightCm]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // scene dengan warna latar
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(PRODUCT_INITIAL_BACKGROUND);

    // kamera perspektif (aspect diatur saat resize)
    const camera = new THREE.PerspectiveCamera(PRODUCT_CAMERA.fov, 1, PRODUCT_CAMERA.near, PRODUCT_CAMERA.far);
    camera.position.set(...PRODUCT_CAMERA.position);

    // renderer: antialias, tone mapping netral, bayangan PCF; bila WebGL gagal tampilkan pesan
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      console.warn("[penampil] WebGL tidak tersedia", err);
      queueMicrotask(() => setStatus("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, PRODUCT_MAX_PIXEL_RATIO));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    mount.appendChild(renderer.domElement);

    // environment softbox untuk pantulan kain
    const env = createStudioEnvironment(renderer);
    scene.environment = env;

    // lampu key (memberi bayangan), fill, rim, hemisphere, dan sorot dinding
    const key = new THREE.DirectionalLight();
    key.position.set(...PRODUCT_KEY_LIGHT_POSITION);
    key.castShadow = true;
    key.shadow.mapSize.set(PRODUCT_KEY_SHADOW.mapSize, PRODUCT_KEY_SHADOW.mapSize);
    Object.assign(key.shadow.camera, { left: PRODUCT_KEY_SHADOW.left, right: PRODUCT_KEY_SHADOW.right, top: PRODUCT_KEY_SHADOW.top, bottom: PRODUCT_KEY_SHADOW.bottom, near: PRODUCT_KEY_SHADOW.near, far: PRODUCT_KEY_SHADOW.far });
    key.shadow.bias = PRODUCT_KEY_SHADOW.bias;
    key.shadow.normalBias = PRODUCT_KEY_SHADOW.normalBias;
    const fill = new THREE.DirectionalLight();
    fill.position.set(...PRODUCT_FILL_LIGHT_POSITION);
    const rim = new THREE.DirectionalLight();
    rim.position.set(...PRODUCT_RIM_LIGHT_POSITION);
    const hemi = new THREE.HemisphereLight();
    const pool = new THREE.SpotLight(PRODUCT_POOL_LIGHT.color, 0, 0, PRODUCT_POOL_LIGHT.angle, PRODUCT_POOL_LIGHT.penumbra, PRODUCT_POOL_LIGHT.decay);
    pool.position.set(...PRODUCT_POOL_LIGHT.position);
    pool.target.position.set(...PRODUCT_POOL_LIGHT.target);
    scene.add(key, fill, rim, hemi, pool, pool.target);

    // OrbitControls: drag untuk memutar, scroll untuk zoom
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...PRODUCT_CONTROLS.target);
    controls.enableDamping = true;
    controls.minDistance = PRODUCT_CONTROLS.minDistance;
    controls.maxPolarAngle = PRODUCT_CONTROLS.maxPolarAngle;

    // pasang set (latar + perabot + warna lampu) dan kain sesuai pilihan sekarang
    let stage: ReturnType<typeof buildSet> | null = null;
    let stageId: SetId | null = null;
    let mukena: Mukena | null = null;
    let disposed = false;
    const apply = () => {
      const { variant: v, pose: ps, setId: id, perabot: pb, heightCm: cm } = stateRef.current;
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
      mukena?.group.scale.setScalar(heightScale(cm)); // tinggi manekin; kaki tetap di lantai
      void mukena?.setVariant(v, ps).catch((err) => console.warn("[penampil] kain gagal dimuat", err));
    };
    applyRef.current = apply;
    apply();

    // muat model mukena dengan progres
    loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy(), onProgress: (r) => !disposed && setProgress(r) })
      .then(async (m) => {
        await m.setVariant(stateRef.current.variant, stateRef.current.pose);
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

    // resize: canvas mengikuti wadah, layar tegak memakai fov lebih lebar
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < PRODUCT_CAMERA.portraitBelowAspect ? PRODUCT_CAMERA.portraitFov : PRODUCT_CAMERA.fov;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // animation loop, hanya berjalan saat penampil terlihat di layar
    const frame = () => {
      controls.update();
      renderer.render(scene, camera);
    };
    const io = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null));
    io.observe(mount);

    // bersihkan semua saat komponen dilepas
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
