"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import Arrow from "@/components/Arrow";
import { createStudio, loadMukena, type Mukena } from "@/lib/mukena";
import { createGarden } from "@/lib/garden";
import { PRODUCTS } from "@/lib/products";

// Hero bercerita: satu mukena 3D di taman, kamera bergerak mengikuti scroll melewati empat "bab".
type Shot = { pos: [number, number, number]; look: [number, number, number]; turn: number };
const SHOTS: Shot[] = [
  { pos: [0, 1.15, 4.7], look: [0, 0.9, 0], turn: -0.35 }, // seluruh badan
  { pos: [0, 1.6, 1.55], look: [0, 1.5, 0], turn: 0.5 }, // wajah dan kerudung
  { pos: [0, 0.85, 1.9], look: [0, 0.6, 0], turn: -0.45 }, // renda di hem
  { pos: [0, 1.2, 4.5], look: [0, 0.9, 0], turn: Math.PI * 2 - 0.3 }, // berputar penuh
];

const CHAPTERS = [
  { title: "Mukena dua potong Nayyara", body: "Telekung sampai lutut dan rok panjang, dalam 11 warna dan motif. Gulir untuk melihatnya dari dekat." },
  { title: "Kerudung mukena rapat di dagu", body: "Bukaan hanya memperlihatkan wajah, dari dahi sampai dagu. Telekung jatuh lembut di pundak." },
  { title: "Detail di tepi mukena", body: "Renda dan bordir mengikuti lengkung hem, dari jalur tengah depan sampai ujung rok." },
  { title: "Pilih warna mukena", body: "Ganti kainnya dan lihat bagaimana ia jatuh dari segala sisi." },
];

const ease = (t: number) => t * t * (3 - 2 * t);

export default function HeroStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mukenaRef = useRef<Mukena | null>(null);
  const [chapter, setChapter] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [variant, setVariant] = useState("renda-sage");
  const variantRef = useRef(variant);

  useEffect(() => {
    variantRef.current = variant;
    void mukenaRef.current?.setVariant(variant);
  }, [variant]);

  useEffect(() => {
    const mount = mountRef.current;
    const section = sectionRef.current;
    if (!mount || !section) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      console.warn("[hero] WebGL tidak tersedia", err);
      queueMicrotask(() => setStatus("failed"));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.debug.onShaderError = () => setStatus("failed"); // GPU menolak shader: pakai gambar diam
    mount.appendChild(renderer.domElement);
    const studio = createStudio(renderer, 2048, { floor: false });
    const garden = createGarden(renderer, studio.scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let disposed = false;
    loadMukena({ anisotropy: renderer.capabilities.getMaxAnisotropy() })
      .then(async (m) => {
        await m.setVariant(variantRef.current);
        if (disposed) return m.dispose();
        mukenaRef.current = m;
        studio.scene.add(m.group);
        setStatus("ready");
      })
      .catch((err) => {
        console.warn("[hero] model gagal dimuat", err);
        if (!disposed) setStatus("failed");
      });

    let wide = true;
    let free = 0; // ponsel: dasar ruang kosong di atas kartu teks (px)
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      wide = w >= 900;
      garden.fit(wide);
      // di layar lebar model di kanan (teks di kiri); di ponsel bingkai diatur per frame di atas kartu
      if (wide) camera.setViewOffset(w, h, -w * 0.18, -h * 0.03, w, h);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let target = 0;
    let current = 0;
    let shown = 0;
    const onScroll = () => {
      const r = section.getBoundingClientRect();
      const span = r.height - mount.clientHeight;
      target = THREE.MathUtils.clamp(-r.top / Math.max(span, 1), 0, 1) * (SHOTS.length - 1);
      const c = Math.round(target);
      if (c !== shown) {
        shown = c;
        setChapter(c);
      }
    };
    onScroll();
    current = target;
    window.addEventListener("scroll", onScroll, { passive: true });

    let pointer = 0;
    const onPointer = (e: PointerEvent) => (pointer = (e.clientX / window.innerWidth - 0.5) * 0.35);
    window.addEventListener("pointermove", onPointer, { passive: true });

    const look = new THREE.Vector3();
    const next = new THREE.Vector3();
    const timer = new THREE.Timer();
    let time = 0;
    const frame = () => {
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      time += dt;
      current = reduced ? target : current + (target - current) * (1 - Math.exp(-dt * 5));
      const i = Math.min(Math.floor(current), SHOTS.length - 2);
      const t = ease(current - i);
      const s0 = SHOTS[i];
      const s1 = SHOTS[i + 1];
      look.fromArray(s0.look).lerp(next.fromArray(s1.look), t);
      camera.position.fromArray(s0.pos).lerp(next.fromArray(s1.pos), t);
      let far = 1;
      const card = cardRef.current;
      if (!wide && card) {
        const { clientWidth: w, clientHeight: h } = mount;
        const top = 64; // tinggi menu
        const edge = card.getBoundingClientRect().top - mount.getBoundingClientRect().top;
        free = free ? free + (edge - free) * (1 - Math.exp(-dt * 6)) : edge;
        const room = Math.max(free - top, 160);
        // bidikan seluruh badan (jarak > 3 m) harus muat utuh di ruang itu; bidikan dekat cukup mundur sedikit
        const full = Math.max(1.2, (1.9 * h) / room / (2 * Math.tan(THREE.MathUtils.degToRad(15))) / 4.6);
        const farOf = (s: Shot) => (s.pos[2] > 3 ? full : 1.35);
        far = THREE.MathUtils.lerp(farOf(s0), farOf(s1), t);
        camera.setViewOffset(w, h, 0, h / 2 - (top + room / 2), w, h);
      }
      camera.position.sub(look).multiplyScalar(far).add(look);
      camera.lookAt(look);
      if (mukenaRef.current) {
        mukenaRef.current.group.rotation.y = THREE.MathUtils.lerp(s0.turn, s1.turn, t) + (reduced ? 0 : pointer + Math.sin(time * 0.5) * 0.06);
      }
      renderer.render(studio.scene, camera);
    };
    // hanya menggambar saat hero terlihat
    const io = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null));
    io.observe(mount);

    return () => {
      disposed = true;
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      renderer.setAnimationLoop(null);
      mukenaRef.current?.dispose();
      mukenaRef.current = null;
      garden.dispose();
      studio.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const c = CHAPTERS[chapter];
  return (
    <div ref={sectionRef} className="story" role="region" aria-label="Sorotan mukena">
      <div className="story__view">
        {status === "failed" && <img className="story__still" src="/stills/renda-sage-penuh.webp" alt="Mukena Sage Renda dipakai manekin" />}
        <div ref={mountRef} className="story__mount" aria-hidden="true" style={{ visibility: status === "failed" ? "hidden" : "visible" }} />

        <div className="wrap story__wrap">
          <div ref={cardRef} className="story__card" aria-live="polite">
            {chapter === 0 ? <h1>{c.title}</h1> : <h2>{c.title}</h2>}
            <p>{c.body}</p>
            {chapter === 3 && (
              <div className="swatches" role="group" aria-label="Pilih warna">
                {PRODUCTS.map((p) => (
                  <button key={p.id} type="button" className="swatch" title={p.name} aria-label={p.name} aria-pressed={variant === p.id} onClick={() => setVariant(p.id)}>
                    <span style={{ background: p.swatch }} />
                  </button>
                ))}
              </div>
            )}
            <div className="btn-row">
              <a className="btn btn--primary" href="/kontak#tanya">Tanyakan stok<Arrow /></a>
              <a className="btn btn--secondary" href={chapter === 3 ? `/produk/${variant}` : "/produk"}>
                {chapter === 3 ? "Putar dalam 3D" : "Lihat 11 mukena"}
              </a>
            </div>
          </div>
        </div>

        <ol className="story__dots" aria-hidden="true">
          {CHAPTERS.map((x, i) => (
            <li key={x.title} data-on={i === chapter || undefined} />
          ))}
        </ol>

        {status === "loading" && <p role="status" className="viewer__status story__status">Memuat taman 3D…</p>}
      </div>
    </div>
  );
}
