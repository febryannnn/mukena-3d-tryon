"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";

// sudut foto katalog: ukuran gambar, posisi kamera, titik pandang, putaran model, ground = latar warna halaman
type View = "penuh" | "samping" | "wajah" | "renda" | "kain" | "belakang";
const VIEWS: Record<View, { w: number; h: number; pos: [number, number, number]; look: [number, number, number]; turn: number; ground: boolean }> = {
  penuh: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: -0.28, ground: false },
  samping: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: 1.15, ground: false },
  wajah: { w: 1200, h: 1200, pos: [0, 1.6, 1.28], look: [0, 1.49, 0], turn: 0.42, ground: true },
  renda: { w: 1200, h: 1200, pos: [0.05, 0.78, 1.42], look: [0.02, 0.6, 0], turn: -0.22, ground: true },
  kain: { w: 1200, h: 1200, pos: [0, 1.14, 1.05], look: [0, 1.08, 0], turn: 0.55, ground: true },
  belakang: { w: 900, h: 1200, pos: [0, 1.05, 4.35], look: [0, 0.865, 0], turn: Math.PI - 0.35, ground: false },
};
// kamera foto, warna permukaan halaman untuk potongan dekat, resolusi bayangan, kualitas WebP
const CAMERA = { fov: 26, near: 0.05, far: 50 };
const PAGE_BACKGROUND = 0xebe2d6;
const SHADOW_MAP_SIZE = 2048;
const WEBP_QUALITY = 0.92;

declare global {
  interface Window {
    __shot?: (variant: string, view: View, pose?: string) => Promise<string>;
  }
}

// halaman /render: window.__shot(produk, sudut, pose?) memotret model jadi data URL WebP (dipakai scripts/render-stills.mjs).
// pose boleh dikosongkan; bawaannya pose asli produk itu.
export default function StillStudio() {
  useEffect(() => {
    // renderer transparan yang menyimpan isi canvas supaya bisa dibaca toDataURL
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    // scene studio tiga titik
    const studio = createStudio(renderer, SHADOW_MAP_SIZE);
    let model: Promise<Mukena> | null = null;
    window.__shot = async (variant, view, pose) => {
      // model dimuat sekali pada foto pertama
      model ??= loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() }).then((m) => {
        studio.scene.add(m.group);
        return m;
      });
      const m = await model;
      await m.setVariant(variant, pose);
      const v = VIEWS[view];
      renderer.setSize(v.w, v.h, false);
      renderer.setClearColor(PAGE_BACKGROUND, v.ground ? 1 : 0);
      // kamera untuk sudut ini
      const camera = new THREE.PerspectiveCamera(CAMERA.fov, v.w / v.h, CAMERA.near, CAMERA.far);
      camera.position.set(...v.pos);
      camera.lookAt(...v.look);
      m.group.rotation.y = v.turn;
      renderer.render(studio.scene, camera);
      return renderer.domElement.toDataURL("image/webp", WEBP_QUALITY);
    };
    return () => {
      delete window.__shot;
      studio.dispose();
      renderer.dispose();
    };
  }, []);
  return <p style={{ padding: 24 }}>Studio render siap.</p>;
}
