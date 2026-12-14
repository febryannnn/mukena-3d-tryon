"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";
import { STILL_VIEWS, STILL_CAMERA, STILL_PAGE_BACKGROUND, STILL_SHADOW_MAP_SIZE, STILL_WEBP_QUALITY, type StillView } from "@/lib/config";

declare global {
  interface Window {
    __shot?: (variant: string, view: StillView, pose?: string) => Promise<string>;
  }
}

// halaman /render: window.__shot(produk, sudut, pose?) memotret model jadi data URL WebP (dipakai scripts/render-stills.mjs).
// pose boleh dikosongkan; bawaannya pose asli produk itu.
export default function StillStudio() {
  useEffect(() => {
    // renderer transparan yang menyimpan isi canvas supaya bisa dibaca toDataURL
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    // scene studio tiga titik
    const studio = createStudio(renderer, STILL_SHADOW_MAP_SIZE);
    let model: Promise<Mukena> | null = null;
    window.__shot = async (variant, view, pose) => {
      // model dimuat sekali pada foto pertama
      model ??= loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() }).then((m) => {
        studio.scene.add(m.group);
        return m;
      });
      const m = await model;
      await m.setVariant(variant, pose);
      const v = STILL_VIEWS[view];
      renderer.setSize(v.w, v.h, false);
      renderer.setClearColor(STILL_PAGE_BACKGROUND, v.ground ? 1 : 0);
      // kamera untuk sudut ini
      const camera = new THREE.PerspectiveCamera(STILL_CAMERA.fov, v.w / v.h, STILL_CAMERA.near, STILL_CAMERA.far);
      camera.position.set(...v.pos);
      camera.lookAt(...v.look);
      m.group.rotation.y = v.turn;
      renderer.render(studio.scene, camera);
      return renderer.domElement.toDataURL("image/webp", STILL_WEBP_QUALITY);
    };
    return () => {
      delete window.__shot;
      studio.dispose();
      renderer.dispose();
    };
  }, []);
  return <p style={{ padding: 24 }}>Studio render siap.</p>;
}
