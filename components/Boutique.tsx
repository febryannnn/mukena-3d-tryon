"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import ProductInfo from "@/components/ProductInfo";
import TurnViewer from "@/components/TurnViewer";
import { atmosphereNow, createBoutique, createWalker, FIGURE_IDS, STATIONS, type Atmosphere, type StationId } from "@/lib/boutique";
import { findProduct } from "@/lib/products";

type Engine = ReturnType<typeof createBoutique>;
const ATMOS: { id: Atmosphere | "auto"; label: string; icon: string }[] = [
  { id: "pagi", label: "Day", icon: "☀" },
  { id: "senja", label: "Sunset", icon: "◐" },
  { id: "malam", label: "Evening", icon: "☾" },
  { id: "auto", label: "Auto", icon: "" },
];

// Home: butik virtual layar penuh (lib/boutique.ts) dengan antarmuka di atasnya.
export default function Boutique() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const walkerRef = useRef<ReturnType<typeof createWalker> | null>(null);
  const pinsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<"loading" | "entering" | "ready" | "failed">("loading");
  const [station, setStation] = useState<StationId>("salon");
  const [atmos, setAtmos] = useState<Atmosphere | "auto">("pagi");
  const [open, setOpen] = useState<{ index: number; product: string } | null>(null);
  const [figures, setFigures] = useState<string[]>(() => [...FIGURE_IDS]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (err) {
      console.warn("[butik] WebGL tidak tersedia", err);
      queueMicrotask(() => setPhase("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.debug.onShaderError = () => setPhase("failed");
    mount.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
    const engine = createBoutique(renderer, {
      onProgress: (r) => setProgress(r),
      onReady: () => {
        setPhase("entering");
        setTimeout(() => setPhase("ready"), 900);
      },
      onError: (err) => {
        console.warn("[butik] gagal dimuat", err);
        setPhase("failed");
      },
    });
    engineRef.current = engine;
    const walker = createWalker(camera);
    walkerRef.current = walker;
    walker.goTo(STATIONS[0].view, true);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 0.8 ? 66 : 50; // layar tegak: pandangan lebih lebar
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // drag to look around
    let drag: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY };
      mount.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      walker.look(e.clientX - drag.x, e.clientY - drag.y);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => (drag = null);
    mount.addEventListener("pointerdown", down);
    mount.addEventListener("pointermove", move);
    mount.addEventListener("pointerup", up);
    mount.addEventListener("pointercancel", up);
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName));
    const keydown = (e: KeyboardEvent) => {
      if (typing(e.target) || dialogRef.current?.open || e.metaKey || e.ctrlKey) return;
      if (walker.key(e.key, true)) e.preventDefault();
    };
    const keyup = (e: KeyboardEvent) => walker.key(e.key, false);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", walker.clearKeys);

    const v = new THREE.Vector3();
    const timer = new THREE.Timer();
    let visible = true;
    const frame = () => {
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      if (dialogRef.current?.open) return; // dialog modal menutupi butik; TurnViewer punya renderer sendiri
      walker.update(dt);
      engine.tick(dt);
      renderer.render(engine.scene, camera);
      // penanda "+" mengikuti dada tiap manekin
      const { clientWidth: w, clientHeight: h } = mount;
      engine.figures.forEach((f, i) => {
        const pin = pinsRef.current[i];
        if (!pin) return;
        v.copy(f.anchor).project(camera);
        const dist = camera.position.distanceTo(f.anchor);
        const show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && dist < 13;
        pin.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
        pin.dataset.show = show ? "1" : "0";
      });
    };
    renderer.setAnimationLoop(frame);
    const onVis = () => {
      visible = !document.hidden;
      renderer.setAnimationLoop(visible ? frame : null);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      mount.removeEventListener("pointerdown", down);
      mount.removeEventListener("pointermove", move);
      mount.removeEventListener("pointerup", up);
      mount.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", walker.clearKeys);
      renderer.setAnimationLoop(null);
      engine.dispose();
      engineRef.current = null;
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // suasana; "auto" mengikuti jam dan diperbarui tiap menit
  useEffect(() => {
    const apply = () => engineRef.current?.setAtmosphere(atmos === "auto" ? atmosphereNow() : atmos);
    apply();
    if (atmos !== "auto") return;
    const id = setInterval(apply, 60_000);
    return () => clearInterval(id);
  }, [atmos]);

  const go = (id: StationId) => {
    setStation(id);
    walkerRef.current?.goTo(STATIONS.find((s) => s.id === id)!.view);
  };

  const openFigure = (index: number) => {
    setOpen({ index, product: figures[index] });
    dialogRef.current?.showModal();
  };
  const closeDialog = () => {
    dialogRef.current?.close();
  };
  const change = (product: string) => {
    if (!open) return;
    setOpen({ ...open, product });
    setFigures((f) => f.map((x, i) => (i === open.index ? product : x)));
    engineRef.current?.setFigureVariant(open.index, product); // manekin di ruang ikut berganti
  };

  const st = STATIONS.find((s) => s.id === station)!;
  return (
    <div className="boutique" data-phase={phase}>
      <div ref={mountRef} className="boutique__canvas" aria-hidden="true" />

      {figures.map((id, i) => (
        <button
          key={i}
          ref={(el) => {
            pinsRef.current[i] = el;
          }}
          type="button"
          className="pin"
          data-show="0"
          aria-label={`View ${findProduct(id)?.name}`}
          onClick={() => openFigure(i)}
        >
          <span aria-hidden="true">+</span>
          <em>{findProduct(id)?.name}</em>
        </button>
      ))}

      <section className="caption" aria-live="polite" key={st.id}>
        <p className="kicker">{st.kicker}</p>
        {st.id === "salon" ? <h1 className="caption__title">{st.title}</h1> : <h2 className="caption__title">{st.title}</h2>}
        <p className="caption__body">{st.body}</p>
      </section>

      <nav className="stations" aria-label="Rooms">
        {STATIONS.map((s, i) => (
          <button key={s.id} type="button" aria-current={s.id === station || undefined} onClick={() => go(s.id)}>
            <span className="stations__no">0{i + 1}</span>
            {s.label}
          </button>
        ))}
      </nav>

      <div className="atmos" role="radiogroup" aria-label="Atmosphere">
        <span className="atmos__label">Atmosphere</span>
        {ATMOS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={atmos === a.id} onClick={() => setAtmos(a.id)}>
            {a.icon && <span aria-hidden="true">{a.icon}</span>}
            {a.label}
          </button>
        ))}
      </div>

      <p className="hint">
        <span className="keys" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
        <span className="hint__keys">move</span>
        <span className="hint__sep" aria-hidden="true" />
        drag to look around
      </p>
      <button
        type="button"
        className="icon-btn fullscreen"
        aria-label="Full screen"
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
      </button>

      <div className="loader" aria-hidden={phase === "ready"} role="status">
        <div className="loader__brand">
          <img src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={150} height={78} />
        </div>
        <div className="loader__mid">
          <h2 className="loader__title">{phase === "failed" ? "The 3D boutique can’t open on this device." : "Preparing your boutique."}</h2>
          <p className="loader__note">{phase === "failed" ? "You can still browse the collection in photographs." : progress < 0.5 ? "Setting the light…" : "Dressing the mannequins…"}</p>
          {phase === "failed" ? (
            <Link className="btn btn--dark" href="/produk">View the collection <span aria-hidden="true">→</span></Link>
          ) : (
            <div className="loader__bar" role="progressbar" aria-label="Loading the boutique" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <span style={{ transform: `scaleX(${progress})` }} />
            </div>
          )}
          {phase !== "failed" && <p className="loader__wait">You’ll be shown in automatically.</p>}
        </div>
        <p className="loader__foot kicker">The virtual boutique · Collection № 01</p>
      </div>

      <dialog ref={dialogRef} className="product-dialog" aria-label="Product details" onClose={() => setOpen(null)} onClick={(e) => e.target === dialogRef.current && closeDialog()}>
        {open && (
          <div className="product-dialog__grid">
            <div className="product-dialog__stage">
              <p className="kicker">From every side</p>
              <TurnViewer variant={open.product} />
              <p className="product-dialog__hint">← Drag to turn 360° →</p>
            </div>
            <div className="product-dialog__info">
              <button type="button" className="icon-btn product-dialog__close" aria-label="Close" onClick={closeDialog}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.3" /></svg>
              </button>
              <ProductInfo id={open.product} onChange={change} />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
