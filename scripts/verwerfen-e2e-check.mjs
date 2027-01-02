#!/usr/bin/env node
/**
 * W26 P1: Abbruchkriterium real ausloesen.
 * Startet 12 markierte eigene Burner und 20 unmarkierte Fremd-Burner, wartet
 * auf loadavg >= 27 (Fremdlast > 14), laedt check-wellens --nur w13 mit
 * 1-s-Proben und prueft Exit 2 sowie verwerfen.verworfen=true.
 *
 * Aufruf: node scripts/verwerfen-e2e-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const REPORT_FILE = path.join(ROOT, "screenshots", "wellen", "uebersicht.json");
const OUT_FILE = path.join(ROOT, "screenshots", "wellen", "w26-p1.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const leseLast = () => {
  try {
    return Number(fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/)[0]) || 0;
  } catch {
    return 0;
  }
};

const pids = [];
let bericht = { ok: false, eigene: 12, fremdBurner: 20, probeMs: 1000 };
try {
  const envFremd = { ...process.env };
  delete envFremd.HAUSBOARD_BURNER;
  for (let i = 0; i < 12; i += 1) {
    pids.push(spawn("yes", [], { cwd: ROOT, env: { ...process.env, HAUSBOARD_BURNER: "1" }, stdio: "ignore" }));
  }
  for (let i = 0; i < 20; i += 1) {
    pids.push(spawn("yes", [], { cwd: ROOT, env: envFremd, stdio: "ignore" }));
  }
  const tWarte = Date.now();
  while (leseLast() < 27 && Date.now() - tWarte < 90000) await sleep(500);
  bericht.warteS = Number(((Date.now() - tWarte) / 1000).toFixed(2));
  bericht.startLast = leseLast();
  const t0 = Date.now();
  const res = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, "check-wellens.mjs"), "--nur", "w13"], {
    cwd: ROOT,
    env: { ...process.env, HAUSBOARD_LAST_PROBE_MS: "1000" },
    encoding: "utf8",
    timeout: 180000,
  });
  bericht.dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
  bericht.exit = res.status;
  try {
    const j = JSON.parse(fs.readFileSync(REPORT_FILE, "utf8"));
    bericht.verwerfen = j.verwerfen ?? null;
    bericht.lastProbe = j.lastProbe?.zusammenfassung ?? null;
    bericht.gruen = j.gruen ?? null;
    bericht.rot = j.rot ?? null;
    bericht.erstellt = j.erstellt ?? null;
  } catch {
    bericht.fehler = "Kein Bericht gelesen";
  }
  bericht.ok = Boolean(
    bericht.exit === 2 &&
      bericht.verwerfen?.aktiv === true &&
      bericht.verwerfen?.verworfen === true &&
      (bericht.verwerfen?.maxFolge ?? 0) >= 2,
  );
  console.log(
    `W26 P1 Verwerfen: Start ${bericht.startLast}, Exit ${bericht.exit}, Dauer ${bericht.dauerS} s, ` +
      `verworfen=${bericht.verwerfen?.verworfen}, maxFolge=${bericht.verwerfen?.maxFolge}, ok=${bericht.ok}`,
  );
} catch (error) {
  bericht.fehler = String(error?.stack ?? error);
  console.error(bericht.fehler);
} finally {
  for (const p of pids) {
    try {
      p.kill("SIGKILL");
    } catch {
      // egal
    }
  }
  await sleep(800);
}
try {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(bericht, null, 2));
} catch {
  // egal
}
process.exit(bericht.ok ? 0 : 1);
