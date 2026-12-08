"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";

// Mukena berdiri di latar krem panel produk; seret untuk memutar 360°.
export default function TurnViewer({ variant }: { variant: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const mukenaRef = useRef<Mukena | null>(null);
  const variantRef = useRef(variant);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    variantRef.current = variant;
    void mukenaRef.current?.setVariant(variant);
  }, [variant]);

  useEffect(() => {
    const mount = ref.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    const studio = createStudio(renderer, 1024);
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    let disposed = false;
    let turn = -0.4;
    let target = -0.4;
    let idle = true;

    loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() })
      .then(async (m) => {
        await m.setVariant(variantRef.current);
        if (disposed) return m.dispose();
        mukenaRef.current = m;
        studio.scene.add(m.group);
        setReady(true);
      })
      .catch((err) => console.warn("[panel] model gagal dimuat", err));

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const dist = Math.max(1.95 / (2 * half), 1.3 / (2 * half * camera.aspect));
      camera.position.set(0, 1.0, dist);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let drag: number | null = null;
    const down = (e: PointerEvent) => {
      drag = e.clientX;
      idle = false;
      mount.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (drag === null) return;
      target += (e.clientX - drag) * 0.009;
      drag = e.clientX;
    };
    const up = () => (drag = null);
    mount.addEventListener("pointerdown", down);
    mount.addEventListener("pointermove", move);
    mount.addEventListener("pointerup", up);
    mount.addEventListener("pointercancel", up);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    renderer.setAnimationLoop(() => {
      if (idle && !reduced) target += 0.003; // berputar pelan sampai disentuh
      turn += (target - turn) * 0.12;
      if (mukenaRef.current) mukenaRef.current.group.rotation.y = turn;
      renderer.render(studio.scene, camera);
    });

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
