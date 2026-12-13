"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadMukena, type Mukena } from "@/lib/mukena";
import { buildSet, createStudioEnvironment, lookOf, type SetId } from "@/lib/stage";

// kamera: fov layar lebar / layar tegak (seluruh model tetap masuk), batas dekat-jauh, posisi awal
const CAMERA = { fov: 32, portraitFov: 38, portraitBelowAspect: 0.9, near: 0.1, far: 100, position: [0.4, 1.25, 4.0] as const };
// orbit: titik putar di tengah tubuh model, jarak terdekat, kamera tidak menembus lantai
const CONTROLS = { target: [0, 0.92, 0] as const, minDistance: 1.2, maxPolarAngle: Math.PI / 2 - 0.05 };
// warna latar awal sebelum set dipasang
const INITIAL_BACKGROUND = 0x6f6d69;
const MAX_PIXEL_RATIO = 2;
// posisi lampu (warna dan intensitas tiap set ada di lib/stage.ts)
const KEY_LIGHT_POSITION = [-2.8, 3.6, 3.6] as const;
const FILL_LIGHT_POSITION = [3.2, 1.8, 3] as const;
const RIM_LIGHT_POSITION = [2.4, 3.4, -3.2] as const;
// bayangan lampu key: resolusi peta, batas kamera bayangan, bias
const KEY_SHADOW = { mapSize: 2048, left: -3, right: 3, top: 3.5, bottom: -1.5, near: 1, far: 14, bias: -0.0004, normalBias: 0.02 };
// lampu sorot hangat ke dinding (dipakai set coklat): warna, sudut, penumbra, decay, posisi, arah
const POOL_LIGHT = { color: 0xffd9ae, angle: 0.55, penumbra: 1, decay: 1.6, position: [-3.4, 2.6, 3.4] as const, target: [-0.6, 1.4, -2.7] as const };

// penampil 3D halaman produk: model di panggung photoshoot (lib/stage.ts), bisa diputar dan di-zoom
export default function MukenaScene({ variant, pose, setId, perabot }: { variant: string; pose: string; setId: SetId; perabot: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ variant, pose, setId, perabot });
  const applyRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [progress, setProgress] = useState(0);

  // pilihan kain/set/perabot berubah: terapkan ke scene yang sudah ada
  useEffect(() => {
    stateRef.current = { variant, pose, setId, perabot };
    applyRef.current?.();
  }, [variant, pose, setId, perabot]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // scene dengan warna latar
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(INITIAL_BACKGROUND);

    // kamera perspektif (aspect diatur saat resize)
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
    camera.position.set(...CAMERA.position);

    // renderer: antialias, tone mapping netral, bayangan PCF; bila WebGL gagal tampilkan pesan
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      console.warn("[penampil] WebGL tidak tersedia", err);
      queueMicrotask(() => setStatus("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    mount.appendChild(renderer.domElement);

    // environment softbox untuk pantulan kain
    const env = createStudioEnvironment(renderer);
    scene.environment = env;

    // lampu key (memberi bayangan), fill, rim, hemisphere, dan sorot dinding
    const key = new THREE.DirectionalLight();
    key.position.set(...KEY_LIGHT_POSITION);
    key.castShadow = true;
    key.shadow.mapSize.set(KEY_SHADOW.mapSize, KEY_SHADOW.mapSize);
    Object.assign(key.shadow.camera, { left: KEY_SHADOW.left, right: KEY_SHADOW.right, top: KEY_SHADOW.top, bottom: KEY_SHADOW.bottom, near: KEY_SHADOW.near, far: KEY_SHADOW.far });
    key.shadow.bias = KEY_SHADOW.bias;
    key.shadow.normalBias = KEY_SHADOW.normalBias;
    const fill = new THREE.DirectionalLight();
    fill.position.set(...FILL_LIGHT_POSITION);
    const rim = new THREE.DirectionalLight();
    rim.position.set(...RIM_LIGHT_POSITION);
    const hemi = new THREE.HemisphereLight();
    const pool = new THREE.SpotLight(POOL_LIGHT.color, 0, 0, POOL_LIGHT.angle, POOL_LIGHT.penumbra, POOL_LIGHT.decay);
    pool.position.set(...POOL_LIGHT.position);
    pool.target.position.set(...POOL_LIGHT.target);
    scene.add(key, fill, rim, hemi, pool, pool.target);

    // OrbitControls: drag untuk memutar, scroll untuk zoom
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CONTROLS.target);
    controls.enableDamping = true;
    controls.minDistance = CONTROLS.minDistance;
    controls.maxPolarAngle = CONTROLS.maxPolarAngle;

    // pasang set (latar + perabot + warna lampu) dan kain sesuai pilihan sekarang
    let stage: ReturnType<typeof buildSet> | null = null;
    let stageId: SetId | null = null;
    let mukena: Mukena | null = null;
    let disposed = false;
    const apply = () => {
      const { variant: v, pose: ps, setId: id, perabot: pb } = stateRef.current;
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
      camera.fov = w / h < CAMERA.portraitBelowAspect ? CAMERA.portraitFov : CAMERA.fov;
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
          {status === "failed" ? "The 3D view can’t load on this device." : `Loading the 3D model ${progress > 0 ? Math.round(progress * 100) + "%" : "…"}`}
        </p>
      )}
    </>
  );
}
