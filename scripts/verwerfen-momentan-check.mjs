#!/usr/bin/env node
/**
 * W27 P5: Lauf, der nach dem neuen Momentan-Kriterium verworfen wird.
 * Startet 12 eigene Burner und check-wellens --nur w13. Nach 1,5 s kommen
 * 24 unmarkierte Fremd-Burner dazu: die Momentan-Fremdlast liegt ueber 20,
 * die 1-min-Fremdlast steigt langsamer. Erwartet: Exit 2, verworfen=true,
 * durch=["momentan"], maxFolgeMomentan>=3 und frueher Abbruch.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const REPORT_FILE = path.join(ROOT, "screenshots", "wellen", "uebersicht.json");
const OUT_FILE = path.join(ROOT, "screenshots", "wellen", "w27-p5.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const leseLast = () => {
  try {
    return Number(fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/)[0]) || 0;
  } catch {
    return 0;
  }
};

const pids = [];
let fremdPids = [];
const bericht = { ok: false, eigene: 12, fremdBurner: 24, probeMs: 10000 };
try {
  for (let i = 0; i < 12; i += 1) {
    pids.push(spawn("yes", [], { cwd: ROOT, env: { ...process.env, HAUSBOARD_BURNER: "1" }, stdio: "ignore" }));
  }
  await sleep(800);
  bericht.startLast = leseLast();
  const t0 = Date.now();
  const kind = spawn(process.execPath, [path.join(SCRIPTS_DIR, "check-wellens.mjs"), "--nur", "w13"], {
    cwd: ROOT,
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ausgabe = "";
  let fremdGestartet = false;
  const starteFremd = () => {
    if (fremdGestartet) return;
    fremdGestartet = true;
    const envFremd = { ...process.env };
    delete envFremd.HAUSBOARD_BURNER;
    for (let i = 0; i < 24; i += 1) {
      const p = spawn("yes", [], { cwd: ROOT, env: envFremd, stdio: "ignore" });
      fremdPids.push(p);
      pids.push(p);
    }
  };
  kind.stdout.on("data", (d) => {
    ausgabe += String(d);
    // Erst wenn der Pruefserver bereit ist, damit der Abbruch waehrend der Skripte greift.
    if (ausgabe.includes("Gemeinsamer Browser") || ausgabe.includes("Gemeinsame Ressourcen")) starteFremd();
  });
  kind.stderr.on("data", (d) => (ausgabe += String(d)));
  setTimeout(starteFremd, 30000);
  const exit = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        kind.kill("SIGKILL");
      } catch {
        // egal
      }
      resolve(null);
    }, 240000);
    kind.on("close", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
  bericht.dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
  bericht.exit = exit;
  try {
    const j = JSON.parse(fs.readFileSync(REPORT_FILE, "utf8"));
    bericht.verwerfen = j.verwerfen ?? null;
    bericht.lastProbe = j.lastProbe?.zusammenfassung ?? null;
    bericht.gesamtS = j.gesamtS ?? null;
    bericht.proben = (j.lastProbe?.punkte ?? []).map((p) => ({
      tMs: p.tMs,
      fremd: p.last?.fremd ?? null,
      momentanFremd: p.momentan?.fremd ?? null,
    }));
    bericht.ergebnisseRot = (j.ergebnisse ?? []).filter((e) => !e.ok).map((e) => e.name);
  } catch {
    bericht.fehler = "Kein Bericht gelesen";
  }
  bericht.ok = Boolean(
    bericht.exit === 2 &&
      bericht.verwerfen?.verworfen === true &&
      bericht.verwerfen?.durch?.includes("momentan") &&
      (bericht.verwerfen?.maxFolgeMomentan ?? 0) >= 3 &&
      bericht.verwerfen?.fruehAbgebrochen === true,
  );
  console.log(
    `W27 P5 Momentan-Verwerfen: Exit ${bericht.exit}, Dauer ${bericht.dauerS} s, ` +
      `durch=${JSON.stringify(bericht.verwerfen?.durch)}, maxFolgeMomentan=${bericht.verwerfen?.maxFolgeMomentan}, ` +
      `frueh=${bericht.verwerfen?.fruehAbgebrochen} nach ${bericht.verwerfen?.fruehAbbruchMs} ms, ` +
      `1-min max=${bericht.lastProbe?.fremdMax}, Momentan max=${bericht.lastProbe?.momentanFremdMax}, ok=${bericht.ok}`,
  );
  if (!bericht.ok) console.log(ausgabe.slice(-1500));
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
