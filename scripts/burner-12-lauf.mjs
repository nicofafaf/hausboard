#!/usr/bin/env node
/**
 * W25 P2/W25 P5: 12-Burner-Gesamtlauf mit Lastprotokoll und Abbruchkriterium.
 * Startet eigene Burner (HAUSBOARD_BURNER=1), wartet auf eine Startlast unter
 * der Grenze, laedt check-wellens und verwirft den Lauf bei anhaltender
 * Fremdlastspitze (Exit 2 / verwerfen.verworfen) und startet neu.
 *
 * Aufruf: node scripts/burner-12-lauf.mjs [--versuche 3] [--burner 12] [--startlast 1.2]
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { burnerZeitlimitMs } from "./lib/burner-limit.mjs";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const REPORT_DIR = path.join(ROOT, "screenshots", "wellen");
const REPORT_FILE = path.join(REPORT_DIR, "uebersicht.json");
const OUT_FILE = path.join(REPORT_DIR, "burner-laeufe.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function arg(name, defaultWert) {
  const i = process.argv.indexOf(`--${name}`);
  const wert = i >= 0 ? Number(process.argv[i + 1]) : NaN;
  return Number.isFinite(wert) && wert > 0 ? wert : defaultWert;
}
const maxVersuche = Math.round(arg("versuche", 3));
const burnerAnzahl = Math.round(arg("burner", 12));
const startlastGrenze = arg("startlast", 1.2);
const gueltigeZiel = Math.round(arg("gueltige", 1));
const timeoutS = arg("timeout", 0);
const zeitlimitMs = timeoutS > 0 ? Math.round(timeoutS * 1000) : burnerZeitlimitMs();

function leseLast() {
  try {
    return Number(fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/)[0]) || 0;
  } catch {
    return 0;
  }
}

const gesamt = { erstellt: new Date().toISOString(), burner: burnerAnzahl, startlastGrenze, versuche: maxVersuche, gueltigeZiel, zeitlimitMs, laeufe: [], gewaehlt: null, gueltige: [] };
let gewaehlt = null;
let gueltige = 0;
for (let lauf = 1; lauf <= maxVersuche && gueltige < gueltigeZiel; lauf += 1) {
  const warteStart = Date.now();
  while (leseLast() >= startlastGrenze && Date.now() - warteStart < 180000) await sleep(1000);
  const warteS = Number(((Date.now() - warteStart) / 1000).toFixed(1));
  const pids = [];
  for (let i = 0; i < burnerAnzahl; i += 1) {
    const p = spawn("yes", [], { cwd: ROOT, env: { ...process.env, HAUSBOARD_BURNER: "1" }, stdio: "ignore" });
    pids.push(p);
  }
  await sleep(1000);
  const startLast = leseLast();
  const t0 = Date.now();
  const res = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, "check-wellens.mjs")], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
    timeout: zeitlimitMs,
  });
  const dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
  for (const p of pids) {
    try {
      p.kill("SIGKILL");
    } catch {
      // egal
    }
  }
  await sleep(1500);
  let bericht = null;
  // Bei Zeitueberschritt/Fehler ist der alte Bericht ungueltig.
  const abgebrochen = Boolean(res.error) || res.status === null || res.status === undefined;
  if (!abgebrochen) {
    try {
      bericht = JSON.parse(fs.readFileSync(REPORT_FILE, "utf8"));
    } catch {
      bericht = null;
    }
  } else {
    bericht = null;
  }
  const verworfen = Boolean(bericht?.verwerfen?.verworfen);
  const eintrag = {
    lauf,
    warteS,
    startLast,
    endeLast: leseLast(),
    exit: res.status,
    dauerS,
    gruen: bericht?.gruen ?? null,
    rot: bericht?.rot ?? null,
    gesamtS: bericht?.gesamtS ?? null,
    verworfen,
    verwerfen: bericht?.verwerfen ?? null,
    last: bericht?.last ?? null,
    lastProbe: bericht?.lastProbe?.zusammenfassung ?? null,
    lastProbePunkte: bericht?.lastProbe?.punkte ?? [],
    bildcache: bericht?.bildcache ?? null,
    kopienJeSkript: bericht?.kosten?.kopienJeSkript ?? null,
    ausgabeEnde: `${res.stdout ?? ""}${res.stderr ?? ""}`.trim().split("\n").slice(-8).join("\n"),
  };
  gesamt.laeufe.push(eintrag);
  console.log(
    `Lauf ${lauf}: Start ${startLast} -> Ende ${eintrag.endeLast}, Dauer ${dauerS} s, gruen ${eintrag.gruen}, rot ${eintrag.rot}, verworfen=${verworfen}, abgebrochen=${abgebrochen}.`,
  );
  if (!abgebrochen && bericht && !verworfen) {
    gueltige += 1;
    gesamt.gueltige.push(lauf);
    gewaehlt = eintrag;
    if (gueltige >= gueltigeZiel) break;
  } else if (verworfen) {
    console.log("  Fremdlastspitze: Lauf verworfen, neuer Versuch.");
  } else {
    console.log("  Lauf abgebrochen: neuer Versuch.");
  }
}
gesamt.gewaehlt = gewaehlt ? gewaehlt.lauf : null;
try {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(gesamt, null, 2));
} catch {
  // egal
}
process.exit(gewaehlt && gewaehlt.exit === 0 && gueltige >= gueltigeZiel ? 0 : 1);
