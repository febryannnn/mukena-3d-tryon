"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import ProductInfo from "@/components/ProductInfo";
import TurnViewer from "@/components/TurnViewer";
import { atmosphereNow, createBoutique, createWalker, FIGURE_IDS, STATIONS, type Atmosphere, type StationId } from "@/lib/boutique";
import { homeShapeOf } from "@/lib/motifs";
import { createExterior } from "@/lib/exterior";
import { createPost } from "@/lib/post";
import { findProduct } from "@/lib/products";

type Engine = ReturnType<typeof createBoutique>;

// kamera butik: fov layar lebar / layar tegak (pandangan lebih lebar), batas dekat-jauh
const CAMERA = { fov: 50, portraitFov: 66, portraitBelowAspect: 0.8, near: 0.05, far: 400 };
// batas pixel ratio supaya ringan di layar retina
const MAX_PIXEL_RATIO = 1.75;
// langkah waktu maksimum per frame (detik), supaya animasi tidak melompat setelah tab tertunda
const MAX_FRAME_DT = 0.05;
// penanda "+" hanya tampil bila manekin sedekat ini (meter)
const PIN_MAX_DISTANCE = 13;
// durasi animasi masuk setelah selesai dimuat (ms)
const ENTER_DURATION = 900;

// sudah pernah masuk lewat pintu: kembali ke Home dari halaman lain langsung di dalam butik.
// Muat ulang atau kunjungan baru dimulai dari luar lagi.
let visited = false;
const ENTERED_KEY = "nayyara:masuk";
function alreadyInside() {
  if (visited) return true;
  // menu atas memuat halaman penuh, jadi tanda di memori hilang; cek sessionStorage dan asal halaman
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    return sessionStorage.getItem(ENTERED_KEY) === "1" && nav?.type !== "reload" && document.referrer.startsWith(location.origin);
  } catch {
    return false;
  }
}

// logo di layar loading
// eslint-disable-next-line @next/next/no-img-element
const LOADER_LOGO = <img src="/brand/nayyara-logo-clear.png" alt="Nayyara, Simplicity Choice" width={150} height={78} />;

// tombol pilihan suasana
const ATMOS: { id: Atmosphere | "auto"; label: string; icon: string }[] = [
  { id: "pagi", label: "Day", icon: "☀" },
  { id: "senja", label: "Sunset", icon: "◐" },
  { id: "malam", label: "Evening", icon: "☾" },
  { id: "auto", label: "Auto", icon: "" },
];

// halaman Home: butik virtual layar penuh (lib/boutique.ts) dengan antarmuka di atasnya
export default function Boutique() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const postRef = useRef<ReturnType<typeof createPost> | null>(null);
  const walkerRef = useRef<ReturnType<typeof createWalker> | null>(null);
  const pinsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<"loading" | "outside" | "entering" | "ready" | "failed">("loading");
  const enterRef = useRef<() => void>(() => {});
  const veilRef = useRef<HTMLDivElement>(null);
  const [station, setStation] = useState<StationId>("salon");
  const [atmos, setAtmos] = useState<Atmosphere | "auto">("pagi");
  const [open, setOpen] = useState<{ index: number; product: string; pose: string } | null>(null);
  const [figures, setFigures] = useState<string[]>(() => [...FIGURE_IDS]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // kamera perspektif (aspect diatur saat resize)
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);

    // renderer WebGL; bila gagal, tampilkan pesan dan tautan ke koleksi
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (err) {
      console.warn("[butik] WebGL tidak tersedia", err);
      queueMicrotask(() => setPhase("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.debug.onShaderError = () => setPhase("failed");
    mount.appendChild(renderer.domElement);

    // tampak luar; dibuang setelah pengunjung masuk
    let outside: ReturnType<typeof createExterior> | null = null;
    let outsidePost: ReturnType<typeof createPost> | null = null;
    let alive = true;
    let inside = false;     // butik (dalam) sedang ditampilkan

    let interiorReady = false;
    // render butik sekali di balik tampak luar supaya shader-nya sudah terkompilasi sebelum pengunjung masuk
    let warmInterior = false;
    let leaving = false;
    let loadInterior = () => {};
    const porchShown = new Promise<void>((resolve) => (loadInterior = resolve));

    // scene butik (geometri, material, lampu, bayangan ada di lib/boutique.ts)
    const engine = createBoutique(renderer, {
      onProgress: (r) => setProgress(r),
      onReady: () => {
        interiorReady = true;
        warmInterior = !inside;
        if (!inside || !alive) return; // masih di depan rumah: tunggu pengunjung masuk
        setPhase("entering");
        setTimeout(() => {
          setPhase("ready");
          postRef.current?.arm();
        }, ENTER_DURATION);
      },
      onError: (err) => {
        console.warn("[butik] gagal dimuat", err);
        setPhase("failed");
      },
    }, porchShown);
    engineRef.current = engine;

    // post-processing (AO, bloom, vinyet); bila lambat, dimatikan otomatis
    const post = createPost(renderer, engine.scene, camera);
    postRef.current = post;

    inside = alreadyInside();
    if (!inside) {
      outside = createExterior(renderer);
      outsidePost = createPost(renderer, outside.scene, outside.camera);
      // pintu depan tampil dulu, baru isi butik diunduh di belakang layar
      void outside.ready.catch((e) => console.warn("[butik] tampak luar tidak lengkap", e)).then(() => {
        if (!alive) return;
        if (!leaving && !inside) setPhase("outside");
        loadInterior();
      });
    } else loadInterior();
    const dropOutside = () => {
      outsidePost?.dispose();
      outside?.dispose();
      outside = null;
      outsidePost = null;
    };
    // buka pintu, berjalan masuk, tutup layar sebentar, lalu tampilkan butik
    const enter = () => {
      if (!outside || leaving) return;
      leaving = true;
      setPhase("entering");
      if (veilRef.current) veilRef.current.dataset.on = "1";
      outside.enter(() => {
        if (!alive) return;
        inside = true;
        visited = true;
        try {
          sessionStorage.setItem(ENTERED_KEY, "1");
        } catch {
          // penyimpanan diblokir: tidak apa-apa, tampak luar saja muncul lagi
        }
        dropOutside();
        mount.style.cursor = "";
        if (veilRef.current) veilRef.current.dataset.on = "0";
        if (!interiorReady) return setPhase("loading"); // isi butik belum selesai: layar muat sebentar
        setPhase("ready");
        post.arm();
      });
    };
    enterRef.current = enter;

    // kamera berjalan, mulai di stasiun pertama
    const walker = createWalker(camera);
    walkerRef.current = walker;
    walker.goTo(STATIONS[0].view, true);

    // resize: ukuran canvas mengikuti wadah, layar tegak memakai fov lebih lebar
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      renderer.setSize(w, h);
      post.setSize(w, h, renderer.getPixelRatio());
      camera.aspect = w / h;
      camera.fov = w / h < CAMERA.portraitBelowAspect ? CAMERA.portraitFov : CAMERA.fov;
      camera.updateProjectionMatrix();
      outside?.resize(w, h);
      outsidePost?.setSize(w, h, renderer.getPixelRatio());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // drag untuk melihat sekeliling
    let drag: { x: number; y: number } | null = null;
    const ndc = (e: PointerEvent) => {
      const r = mount.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2] as const;
    };
    const down = (e: PointerEvent) => {
      if (!inside) {
        if (outside?.hitsDoor(...ndc(e))) enter();
        return;
      }
      drag = { x: e.clientX, y: e.clientY };
      mount.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!inside && outside) {
        const [x, y] = ndc(e);
        outside.point(x, y);
        mount.style.cursor = outside.hitsDoor(x, y) ? "pointer" : "default";
        return;
      }
      if (!drag) return;
      walker.look(e.clientX - drag.x, e.clientY - drag.y);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => (drag = null);
    mount.addEventListener("pointerdown", down);
    mount.addEventListener("pointermove", move);
    mount.addEventListener("pointerup", up);
    mount.addEventListener("pointercancel", up);
    // keyboard untuk berjalan, kecuali saat mengetik atau dialog terbuka
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName));
    const keydown = (e: KeyboardEvent) => {
      if (!inside || typing(e.target) || dialogRef.current?.open || e.metaKey || e.ctrlKey) return;
      if (walker.key(e.key, true)) e.preventDefault();
    };
    const keyup = (e: KeyboardEvent) => walker.key(e.key, false);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", walker.clearKeys);

    // ?stats di URL: panel FPS / ms / draw call per frame (klik panel untuk berganti)
    let stats: { dom: HTMLElement; update: () => void; calls: { update: (v: number, max: number) => void } } | null = null;
    if (new URLSearchParams(location.search).has("stats")) {
      renderer.info.autoReset = false; // composer memanggil render berkali-kali per frame; dihitung total per frame
      void import("three/examples/jsm/libs/stats.module.js").then(({ default: Stats }) => {
        if (!alive) return;
        const s = new Stats();
        const calls = s.addPanel(new Stats.Panel("CALLS", "#ff8", "#221"));
        s.dom.style.zIndex = "100";
        mount.parentElement?.appendChild(s.dom);
        stats = { dom: s.dom, update: () => s.update(), calls };
      });
    }

    // animation loop: delta waktu dari Timer, gerakkan kamera, perbarui suasana, render
    const v = new THREE.Vector3();
    const timer = new THREE.Timer();
    const frame = () => {
      timer.update();
      const dt = Math.min(timer.getDelta(), MAX_FRAME_DT);
      // dialog produk menutupi butik dan punya renderer sendiri, jadi butik tidak perlu dirender
      if (dialogRef.current?.open) return;
      if (stats) {
        stats.update();
        stats.calls.update(renderer.info.render.calls, 1000);
        renderer.info.reset();
      }
      walker.update(dt);
      engine.tick(dt); // tetap jalan saat di luar, supaya cermin dan probe cahaya sudah siap ketika masuk
      if (!inside && outside) {
        outside.tick(dt); // bisa berakhir dengan masuk ke butik (tampak luar dibuang)
        if (!inside) {
          if (warmInterior) {
            warmInterior = false;
            post.render(0); // langsung tertimpa tampak luar di frame yang sama, jadi tidak terlihat
          }
          return outsidePost?.render(dt);
        }
      }
      post.render(dt);
      // penanda "+" mengikuti dada tiap manekin
      const { clientWidth: w, clientHeight: h } = mount;
      engine.figures.forEach((f, i) => {
        const pin = pinsRef.current[i];
        if (!pin) return;
        v.copy(f.anchor).project(camera);
        const dist = camera.position.distanceTo(f.anchor);
        const show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && dist < PIN_MAX_DISTANCE;
        pin.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
        pin.dataset.show = show ? "1" : "0";
      });
    };
    renderer.setAnimationLoop(frame);
    // berhenti render saat tab tidak terlihat
    const onVis = () => renderer.setAnimationLoop(document.hidden ? null : frame);
    document.addEventListener("visibilitychange", onVis);

    // bersihkan semua saat komponen dilepas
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
      alive = false;
      stats?.dom.remove();
      dropOutside();
      post.dispose();
      postRef.current = null;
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

  // pindah ke stasiun
  const go = (id: StationId) => {
    setStation(id);
    walkerRef.current?.goTo(STATIONS.find((s) => s.id === id)!.view);
  };

  // buka/tutup dialog produk; change() mengganti kain di dialog dan di manekin
  const openFigure = (index: number) => {
    setOpen({ index, product: figures[index], pose: homeShapeOf(figures[index]) });
    dialogRef.current?.showModal();
  };
  const closeDialog = () => {
    dialogRef.current?.close();
  };
  const changePose = (pose: string) => open && setOpen({ ...open, pose });
  const change = (product: string) => {
    if (!open) return;
    setOpen({ ...open, product });
    setFigures((f) => f.map((x, i) => (i === open.index ? product : x)));
    engineRef.current?.setFigureVariant(open.index, product);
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

      {phase === "outside" && (
        <div className="porch">
          <p className="kicker">Nayyara · Simplicity Choice</p>
          <h1 className="porch__title">Welcome home.</h1>
          <button type="button" className="btn btn--dark" onClick={() => enterRef.current()}>
            Enter the boutique <span aria-hidden="true">→</span>
          </button>
          <p className="porch__hint">or click the front door</p>
        </div>
      )}
      <div ref={veilRef} className="veil" aria-hidden="true" data-on="0" />

      <div className="loader" aria-hidden={phase !== "loading" && phase !== "failed"} role="status">
        <div className="loader__brand">
          {LOADER_LOGO}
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
              <TurnViewer variant={open.product} pose={open.pose} />
              <p className="product-dialog__hint">← Drag to turn 360° →</p>
            </div>
            <div className="product-dialog__info">
              <button type="button" className="icon-btn product-dialog__close" aria-label="Close" onClick={closeDialog}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.3" /></svg>
              </button>
              <ProductInfo id={open.product} onChange={change} shape={open.pose} onShape={changePose} />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
