// Tiap produk di katalog harus punya gambar, tekstur, dan model. Gagal di sini biasanya berarti
// warna baru ditambah tanpa menjalankan scripts/make_motifs.py dan scripts/render-stills.mjs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const { motifs, shapes } = JSON.parse(readFileSync(new URL("lib/motifs.config.json", root), "utf8"));
const missing = (files) => files.filter((f) => !existsSync(new URL(`public/${f}`, root)));
const products = motifs.flatMap((m) => m.colours.map((c) => ({ motif: m, id: `${m.id}-${c.id}` })));

test("every product has a catalogue still", () => {
  assert.ok(products.length > 0);
  assert.deepEqual(missing(products.map((p) => `stills/${p.id}-penuh.webp`)), []);
});

test("every product has its fabric textures", () => {
  const parts = (m) => ["telekung", "rok", ...(m.kain ? ["kain"] : [])];
  assert.deepEqual(missing(products.flatMap((p) => parts(p.motif).map((part) => `textures/motif/${p.id}-${part}.webp`))), []);
});

test("every pose has its model and edge mask", () => {
  assert.deepEqual(missing(shapes.flatMap((s) => [`models/${s.model}.glb`, ...(s.cut ? [`textures/motif/shape-${s.id}.webp`] : [])])), []);
});
