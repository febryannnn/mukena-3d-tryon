// Data toko (lib/info.config.ts) harus punya isian untuk tiap motif di katalog, dan angkanya masuk akal.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FAQ, fitFor, HEIGHT_OPTIONS, heightScale, SERIES_INFO } from "../lib/info.config.ts";

const { motifs } = JSON.parse(readFileSync(new URL("../lib/motifs.config.json", import.meta.url), "utf8"));

test("every motif has shop info", () => {
  assert.deepEqual(motifs.filter((m) => !SERIES_INFO[m.id]).map((m) => m.id), []);
});

test("size ranges are ordered and prices are positive", () => {
  for (const [id, s] of Object.entries(SERIES_INFO)) {
    for (const r of [s.fitBB, s.fitTB]) if (r) assert.ok(r[0] < r[1], `${id}: range ${r}`);
    if (s.priceIdr !== undefined) assert.ok(s.priceIdr > 0, `${id}: price`);
  }
});

test("height options scale around the default mannequin and fit check works", () => {
  assert.ok(HEIGHT_OPTIONS.includes(160));
  assert.equal(heightScale(160), 1);
  assert.equal(fitFor(SERIES_INFO.chandani, 160), "fits");
  assert.equal(fitFor(SERIES_INFO.chandani, 150), "outside");
  assert.equal(fitFor(SERIES_INFO.daniyah, 160), "unknown");
});

test("every FAQ entry has a question, an answer and a source", () => {
  for (const f of FAQ) assert.ok(f.q && f.a && (f.source === "mitra" || f.source === "contoh"));
});
