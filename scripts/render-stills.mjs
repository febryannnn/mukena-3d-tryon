// Memotret model 3D menjadi public/stills/*.webp dengan Chrome tanpa jendela.
//   npm run build && npm run start -- -p 3111     (di terminal lain)
//   node scripts/render-stills.mjs http://localhost:3111
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3111";
const root = new URL("..", import.meta.url).pathname.replace(/%20/g, " ");
const out = join(root, "public/stills");
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (!existsSync(chrome)) throw new Error("Chrome tidak ditemukan; set variabel CHROME");

// satu foto "penuh" untuk tiap warna di katalog, plus potret dekat yang dipakai halaman katalog dan kartu berbagi
const { motifs, shapes } = JSON.parse(readFileSync(join(root, "lib/motifs.config.json"), "utf8"));
// pose tiap kartu: warna pertama memakai pose bawaan motifnya, warna berikutnya bergeser satu pose
// (aturan yang sama dengan poseOf di lib/motifs.ts)
const products = motifs.flatMap((m) => {
  const home = Math.max(0, shapes.findIndex((s) => s.id === m.shape));
  return m.colours.map((c, i) => [`${m.id}-${c.id}`, shapes[(home + i) % shapes.length].id]);
});
const shots = [...products.map(([p, pose]) => [p, "penuh", pose]), ["bassamah-original", "wajah", "lavender"]];

const profile = mkdtempSync(join(tmpdir(), "stills-"));
const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${profile}`, "--use-angle=metal", "--ignore-gpu-blocklist", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    target = await fetch("http://127.0.0.1:9333/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page"), () => null);
  }
  if (!target) throw new Error("Chrome tidak menjawab");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => ((ws.onopen = res), (ws.onerror = rej)));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise((res) => (waiting.set(++id, res), ws.send(JSON.stringify({ id, method, params }))));
  const evaluate = async (expression) => {
    const m = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? "gagal");
    return m.result?.result?.value;
  };
  await send("Page.navigate", { url: `${base}/render` });
  for (let i = 0; i < 80 && !(await evaluate("!!window.__shot").catch(() => false)); i++) await sleep(250);
  for (const [variant, view, pose] of shots) {
    const url = await evaluate(`window.__shot(${JSON.stringify(variant)}, ${JSON.stringify(view)}, ${JSON.stringify(pose)})`);
    writeFileSync(join(out, `${variant}-${view}.webp`), Buffer.from(url.split(",")[1], "base64"));
    console.log(`${variant}-${view}.webp`);
  }
  // buang gambar katalog produk lama yang sudah tidak ada di daftar
  const keep = new Set(shots.map(([v, s]) => `${v}-${s}.webp`));
  for (const f of readdirSync(out)) {
    if (f.endsWith(".webp") && !keep.has(f)) {
      rmSync(join(out, f));
      console.log(`dibuang: ${f}`);
    }
  }
  ws.close();
} finally {
  proc.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
