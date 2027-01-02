#!/usr/bin/env node
/**
 * W31 P2: Getrennter, lastarmer Rotprobe-Lauf nur mit Welle w8 und
 * Bildcache-Pruefung. Keine eigenen Burner, kein 12-Burner-Verwerfen.
 * Aufruf: node scripts/w31-p2-rotprobe.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { leseLast, zaehleEigeneBurner } from "./lib/lastmessung.mjs";
import { pruefeRotprobe } from "./lib/rotprobe.mjs";

const ROOT = process.cwd();
const REPORT = path.join(ROOT, "screenshots", "wellen", "uebersicht.json");
const OUT = "/tmp/w31-p2-rotprobe.json";
const startLast = leseLast();
const eigeneVorher = zaehleEigeneBurner();
const t0 = Date.now();
try {
  fs.rmSync(REPORT, { force: true });
} catch {
  // egal
}
const res = spawnSync(process.execPath, [path.join(ROOT, "scripts", "check-wellens.mjs"), "--nur", "w8"], {
  cwd: ROOT,
  env: { ...process.env, HAUSBOARD_BILD_CACHE_FEHLER: "1" },
  encoding: "utf8",
  timeout: 600000,
  maxBuffer: 32 * 1024 * 1024,
});
const dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
let bericht = null;
try {
  bericht = JSON.parse(fs.readFileSync(REPORT, "utf8"));
} catch {
  bericht = null;
}
const urteil = pruefeRotprobe(bericht, res.status);
const endeLast = leseLast();
const eigeneNachher = zaehleEigeneBurner();
const out = {
  ok: urteil.ok && eigeneVorher === 0 && eigeneNachher === 0,
  zeit: new Date().toISOString(),
  dauerS,
  last: { start: startLast, ende: endeLast, eigeneVorher, eigeneNachher },
  urteil,
  bildcache: bericht?.bildcache ?? null,
  verwerfen: bericht
    ? { aktiv: bericht.verwerfen?.aktiv ?? null, verworfen: bericht.verwerfen?.verworfen ?? null, grund: bericht.verwerfen?.grund ?? null }
    : null,
  ergebnisse: (bericht?.ergebnisse ?? []).map((e) => ({ name: e.name, wave: e.wave, ok: e.ok, s: e.s, grund: e.grund })),
  gruende: [...urteil.gruende, ...(eigeneVorher || eigeneNachher ? ["eigene Burner aktiv"] : [])],
  logEnde: `${res.stdout ?? ""}${res.stderr ?? ""}`.trim().split("\n").slice(-12).join("\n"),
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
console.log(`Bericht: ${OUT}, ok=${out.ok}`);
process.exitCode = out.ok ? 0 : 1;
