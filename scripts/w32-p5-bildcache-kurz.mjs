#!/usr/bin/env node
/**
 * W32 P5: Eigener kurzer Bildcache-Rotprobe-Lauf.
 * Nur die zwei betroffenen Seiten/Bildpunkte aus scripts/lib/bildcache-kurz.mjs
 * werden im echten Browser aufgenommen (kein voller w8-Lauf, keine Burner).
 * Der kurze Lauf startet einen eigenen Pruefserver, speichert jeden Bildpunkt
 * normal im Bildcache und prueft ihn danach mit HAUSBOARD_BILD_CACHE_FEHLER=1.
 * Ziel: roter Beleg (mindestens 2 Trefferfehler) in unter 20 s.
 * Aufruf: node scripts/w32-p5-bildcache-kurz.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { leseLast, zaehleEigeneBurner } from "./lib/lastmessung.mjs";
import { urteilBildcacheKurz } from "./lib/bildcache-kurz.mjs";

const ROOT = process.cwd();
const OUT = "/tmp/w32-p5-bildcache-kurz.json";
const startLast = leseLast();
const eigeneVorher = zaehleEigeneBurner();
const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "w32-p5-bildcache-"));
const kostenLog = path.join(cacheDir, "kosten.jsonl");
const t0 = Date.now();
let fehler = "";
let faelle = [];
let metrik = null;
try {
  const vorlauf = pathToFileURL(path.join(ROOT, "scripts", "lib", "pruef-browser-vorlauf.mjs")).href;
  const bisher = process.env.NODE_OPTIONS ? `${process.env.NODE_OPTIONS} ` : "";
  const res = spawnSync(process.execPath, [path.join(ROOT, "scripts", "lib", "w32-p5-bildcache-lauf.mjs")], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_OPTIONS: `${bisher}--import=${vorlauf}`.trim(),
      HAUSBOARD_BILD_CACHE: cacheDir,
      HAUSBOARD_KOSTEN_LOG: kostenLog,
      HAUSBOARD_BILD_CACHE_FEHLER: "",
    },
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.error) fehler = String(res.error.message ?? res.error);
  else if (res.status !== 0) fehler = `Kindprozess Exit ${res.status}: ${`${res.stdout ?? ""}${res.stderr ?? ""}`.trim().split("\n").slice(-3).join(" | ")}`;
  for (const zeile of String(res.stdout ?? "").split("\n")) {
    const text = zeile.trim();
    if (!text.startsWith("{")) continue;
    try {
      const eintrag = JSON.parse(text);
      if (eintrag && typeof eintrag === "object" && eintrag.fall) faelle.push(eintrag);
    } catch {
      // keine JSON-Zeile
    }
  }
  try {
    const zeilen = fs.readFileSync(kostenLog, "utf8").trim().split("\n").filter(Boolean);
    for (const z of zeilen) {
      const m = JSON.parse(z);
      if (!m || typeof m !== "object") continue;
      metrik = metrik ?? { kopien: 0, trefferfehler: 0, screenshots: 0, kontexte: 0, modus: m.modus ?? "" };
      metrik.kopien += Number(m.kopien) || 0;
      metrik.trefferfehler += Number(m.trefferfehler) || 0;
      metrik.screenshots += Number(m.screenshots) || 0;
      metrik.kontexte += Number(m.kontexte) || 0;
    }
  } catch (error) {
    if (!fehler) fehler = `Kostenlog nicht lesbar: ${String(error?.message ?? error).slice(0, 120)}`;
  }
} finally {
  fs.rmSync(cacheDir, { recursive: true, force: true });
}
const dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
const endeLast = leseLast();
const eigeneNachher = zaehleEigeneBurner();
const urteil = urteilBildcacheKurz({
  dauerS,
  trefferfehler: metrik?.trefferfehler ?? 0,
  kopien: metrik?.kopien ?? 0,
  faelle,
  fehler,
});
const out = {
  ok: urteil.ok && eigeneVorher === 0 && eigeneNachher === 0,
  zeit: new Date().toISOString(),
  dauerS,
  unter20s: urteil.unter20s,
  last: { start: startLast, ende: endeLast, eigeneVorher, eigeneNachher },
  urteil,
  metrik,
  faelle,
  gruende: [...urteil.gruende, ...(eigeneVorher || eigeneNachher ? ["eigene Burner aktiv"] : [])],
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
console.log(`Bericht: ${OUT}, ok=${out.ok}, Dauer ${dauerS} s`);
process.exitCode = out.ok ? 0 : 1;
