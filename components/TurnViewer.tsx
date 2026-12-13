"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";

// kamera: fov, tinggi kamera, titik pandang, tinggi & lebar area yang harus muat di layar (meter)
const CAMERA = { fov: 26, near: 0.1, far: 50, height: 1.0, lookAtY: 0.9, frameHeight: 1.95, frameWidth: 1.3 };
// putaran model: sudut awal, kepekaan drag, putaran otomatis per frame, kehalusan (0..1)
const TURN = { start: -0.4, dragSpeed: 0.009, idleSpeed: 0.003, smoothing: 0.12 };
// resolusi peta bayangan studio
const SHADOW_MAP_SIZE = 1024;
const MAX_PIXEL_RATIO = 2;

// mukena berdiri di latar krem panel produk; drag untuk memutar 360°
export default function TurnViewer({ variant, pose }: { variant: string; pose: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const mukenaRef = useRef<Mukena | null>(null);
  const variantRef = useRef({ variant, pose });
  const [ready, setReady] = useState(false);

  // kain berganti tanpa memuat ulang model
  useEffect(() => {
    variantRef.current = { variant, pose };
    void mukenaRef.current?.setVariant(variant, pose);
  }, [variant, pose]);

  useEffect(() => {
    const mount = ref.current;
    if (!mount) return;

    // renderer transparan (latar dari CSS); bila WebGL gagal, cukup tampilkan teks loading
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    mount.appendChild(renderer.domElement);

    // scene studio tiga titik (lib/mukena.ts) dan kamera
    const studio = createStudio(renderer, SHADOW_MAP_SIZE);
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
    let disposed = false;
    let turn = TURN.start;
    let target = TURN.start;
    let idle = true;

    // muat model mukena
    loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() })
      .then(async (m) => {
        await m.setVariant(variantRef.current.variant, variantRef.current.pose);
        if (disposed) return m.dispose();
        mukenaRef.current = m;
        studio.scene.add(m.group);
        setReady(true);
      })
      .catch((err) => console.warn("[panel] model gagal dimuat", err));

    // resize: mundurkan kamera sampai tinggi dan lebar model muat di layar
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const dist = Math.max(CAMERA.frameHeight / (2 * half), CAMERA.frameWidth / (2 * half * camera.aspect));
      camera.position.set(0, CAMERA.height, dist);
      camera.lookAt(0, CAMERA.lookAtY, 0);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // drag horizontal memutar model; putaran otomatis berhenti setelah disentuh
    let drag: number | null = null;
    const down = (e: PointerEvent) => {
      drag = e.clientX;
      idle = false;
      mount.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (drag === null) return;
      target += (e.clientX - drag) * TURN.dragSpeed;
      drag = e.clientX;
    };
    const up = () => (drag = null);
    mount.addEventListener("pointerdown", down);
    mount.addEventListener("pointermove", move);
    mount.addEventListener("pointerup", up);
    mount.addEventListener("pointercancel", up);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // animation loop: putar pelan, haluskan menuju sudut target, render
    renderer.setAnimationLoop(() => {
      if (idle && !reduced) target += TURN.idleSpeed;
      turn += (target - turn) * TURN.smoothing;
      if (mukenaRef.current) mukenaRef.current.group.rotation.y = turn;
      renderer.render(studio.scene, camera);
    });

    // bersihkan semua saat komponen dilepas
    return () => {
      disposed = true;
      ro.disconnect();
      mount.removeEventListener("pointerdown", down);
      mount.removeEventListener("pointermove", move);
      mount.removeEventListener("pointerup", up);
      mount.removeEventListener("pointercancel", up);
      renderer.setAnimationLoop(null);
      mukenaRef.current?.dispose();
      mukenaRef.current = null;
      studio.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="turn" ref={ref} role="img" aria-label="Mukena in 3D. Drag to turn." data-ready={ready || undefined}>
      {!ready && <span className="turn__loading">Loading the 3D model…</span>}
    </div>
  );
}
