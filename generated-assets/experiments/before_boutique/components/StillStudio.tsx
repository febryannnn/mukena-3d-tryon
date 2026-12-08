"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";

type View = "penuh" | "samping" | "wajah" | "renda" | "kain" | "belakang";
const VIEWS: Record<View, { w: number; h: number; pos: [number, number, number]; look: [number, number, number]; turn: number; ground: boolean }> = {
  penuh: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: -0.28, ground: false },
  samping: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: 1.15, ground: false },
  wajah: { w: 1200, h: 1200, pos: [0, 1.6, 1.28], look: [0, 1.49, 0], turn: 0.42, ground: true },
  renda: { w: 1200, h: 1200, pos: [0.05, 0.78, 1.42], look: [0.02, 0.6, 0], turn: -0.22, ground: true },
  kain: { w: 1200, h: 1200, pos: [0, 1.14, 1.05], look: [0, 1.08, 0], turn: 0.55, ground: true },
  belakang: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: Math.PI - 0.35, ground: false },
};

declare global {
  interface Window {
    __shot?: (variant: string, view: View) => Promise<string>;
  }
}

export default function StillStudio() {
  useEffect(() => {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    const studio = createStudio(renderer, 2048);
    let model: Promise<Mukena> | null = null;
    window.__shot = async (variant, view) => {
      model ??= loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() }).then((m) => {
        studio.scene.add(m.group);
        return m;
      });
      const m = await model;
      await m.setVariant(variant);
      const v = VIEWS[view];
      renderer.setSize(v.w, v.h, false);
      renderer.setClearColor(0xebe2d6, v.ground ? 1 : 0); // potongan dekat: di atas warna permukaan halaman
      const camera = new THREE.PerspectiveCamera(26, v.w / v.h, 0.05, 50);
      camera.position.set(...v.pos);
      camera.lookAt(...v.look);
      m.group.rotation.y = v.turn;
      renderer.render(studio.scene, camera);
      return renderer.domElement.toDataURL("image/webp", 0.92);
    };
    return () => {
      delete window.__shot;
      studio.dispose();
      renderer.dispose();
    };
  }, []);
  return <p style={{ padding: 24 }}>Studio render siap.</p>;
}
