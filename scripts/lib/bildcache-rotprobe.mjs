/**
 * W32 P5 / W33 P5: Kurze Bildcache-Rotprobe als wiederverwendbare Funktion.
 * Startet den Kindprozess mit eigenem Temp-Bildcache, sammelt je Bildpunkt
 * Trefferquote, Kopien und Trefferfehler und liefert das Ergebnis fuer
 * /tmp/w32-p5-bildcache-kurz.json und das dauerhafte Wellenprotokoll.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { leseLast, zaehleEigeneBurner } from "./lastmessung.mjs";
import { urteilBildcacheKurz } from "./bildcache-kurz.mjs";

export function fuehreBildcacheRotprobeAus({ root = process.cwd(), env = process.env, out = null } = {}) {
  const startLast = leseLast();
  const eigeneVorher = zaehleEigeneBurner();
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "bildcache-rotprobe-"));
  const kostenLog = path.join(cacheDir, "kosten.jsonl");
  const t0 = Date.now();
  let fehler = "";
  let faelle = [];
  let metrik = null;
  try {
    const vorlauf = pathToFileURL(path.join(root, "scripts", "lib", "pruef-browser-vorlauf.mjs")).href;
    const bisher = env.NODE_OPTIONS ? `${env.NODE_OPTIONS} ` : "";
    // Eigener kurzer Pruefserver: keine geerbte BASE/Shared-DB aus dem Wellenlauf.
    const kindEnv = {
      ...env,
      NODE_OPTIONS: `${bisher}--import=${vorlauf}`.trim(),
      HAUSBOARD_BILD_CACHE: cacheDir,
      HAUSBOARD_KOSTEN_LOG: kostenLog,
      HAUSBOARD_BILD_CACHE_FEHLER: "",
    };
    for (const schluessel of ["BASE", "SW_BASE", "HAUSBOARD_SHARED_CHECK", "TV_CHECK_DB_READY", "TV_CHECK_SERVER_TESTFEHLER"]) {
      delete kindEnv[schluessel];
    }
    const res = spawnSync(process.execPath, [path.join(root, "scripts", "lib", "w32-p5-bildcache-lauf.mjs")], {
      cwd: root,
      env: kindEnv,
      encoding: "utf8",
      timeout: 60000,
      maxBuffer: 16 * 1024 * 1024,
    });
    if (res.error) fehler = String(res.error.message ?? res.error);
    else if (res.status !== 0) fehler = `Kindprozess Exit ${res.status}: ${`${res.stdout ?? ""}${res.stderr ?? ""}`.trim().split("\n").slice(-8).join(" | ")}`;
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
  const gesamteShots = Number(metrik?.screenshots) || faelle.reduce((s, f) => s + (Number(f.shots) || 0), 0);
  const trefferquote = gesamteShots > 0 ? Number(((Number(metrik?.kopien) || 0) / gesamteShots).toFixed(3)) : 0;
  const urteil = urteilBildcacheKurz({
    dauerS,
    trefferfehler: metrik?.trefferfehler ?? 0,
    kopien: metrik?.kopien ?? 0,
    trefferquote,
    shots: gesamteShots,
    faelle,
    fehler,
  });
  const ergebnis = {
    ok: urteil.ok,
    zeit: new Date().toISOString(),
    dauerS,
    unter20s: urteil.unter20s,
    last: { start: startLast, ende: endeLast, eigeneVorher, eigeneNachher },
    urteil,
    metrik,
    faelle,
    gruende: [...urteil.gruende],
  };
  if (out) {
    try {
      fs.writeFileSync(out, JSON.stringify(ergebnis, null, 2));
    } catch {
      // Protokollfehler darf den Lauf nicht kippen.
    }
  }
  return ergebnis;
}
