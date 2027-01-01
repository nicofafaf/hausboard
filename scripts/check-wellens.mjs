#!/usr/bin/env node
/**
 * W8 P5: Ein Befehl für alle Wellen-Prüfungen (W5 bis W8).
 *
 * Läuft nacheinander alle `scripts/wN-pM-check.mjs` (W5: 1–13, W6: 1–12,
 * W7: 1–5, W8: vorhandene p1..pN) und gibt eine gemeinsame Übersicht aus.
 * Aufruf: npm run check:wellen
 *           node scripts/check-wellens.mjs [--nur w5,w7] [--ab w6]
 * Exit 0, wenn alles grün ist, sonst 1.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const REPORT_DIR = path.join(ROOT, "screenshots", "wellen");
const REPORT_FILE = path.join(REPORT_DIR, "uebersicht.json");

/** Pflichtumfang je Welle; W8 wird dynamisch ergänzt (was da ist). */
const PFLICHT = {
  w5: 13,
  w6: 12,
  w7: 5,
};

const DEPS = "/tmp/chromedeps/root";
function checkEnv() {
  const env = { ...process.env };
  const libs = `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
    env.LD_LIBRARY_PATH = env.LD_LIBRARY_PATH ? `${libs}:${env.LD_LIBRARY_PATH}` : libs;
    if (!env.FONTCONFIG_PATH) {
      // Schriftkonfiguration liegt je nach Messumgebung unter /tmp/chromedeps/etc/fonts
      // oder /tmp/chromedeps/root/etc/fonts. Ein falscher Pfad lässt Chromium später abstürzen.
      const fontPfade = ["/tmp/chromedeps/etc/fonts", `${DEPS}/etc/fonts`, "/tmp/chromedeps/root/etc/fonts"];
      const fontPfad = fontPfade.find((p) => fs.existsSync(p));
      if (fontPfad) env.FONTCONFIG_PATH = fontPfad;
    }
  }
  return env;
}

function parseArgs(argv) {
  const out = { nur: null, ab: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--nur" && argv[i + 1]) {
      out.nur = argv[i + 1]
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      i += 1;
    } else if (arg === "--ab" && argv[i + 1]) {
      out.ab = argv[i + 1].trim().toLowerCase();
      i += 1;
    }
  }
  return out;
}

const WAVE_ORDER = ["w5", "w6", "w7", "w8"];

function discover() {
  const vorhanden = fs.existsSync(SCRIPTS_DIR) ? fs.readdirSync(SCRIPTS_DIR) : [];
  const platte = new Map(); // "w5-p1" -> Dateiname
  for (const name of vorhanden) {
    const m = /^(w[5-8])-p(\d+)-check\.mjs$/.exec(name);
    if (m) platte.set(`${m[1]}-p${Number(m[2])}`, name);
  }
  const eintraege = [];
  for (const wave of WAVE_ORDER) {
    let max = PFLICHT[wave] ?? 0;
    if (wave === "w8") {
      const nummern = [];
      for (const key of platte.keys()) {
        const m = /^w8-p(\d+)$/.exec(key);
        if (m) nummern.push(Number(m[1]));
      }
      max = nummern.length > 0 ? Math.max(...nummern) : 0;
      // W8 nur aufnehmen, wenn wirklich Skripte existieren.
      if (max === 0) continue;
    }
    for (let n = 1; n <= max; n += 1) {
      const key = `${wave}-p${n}`;
      eintraege.push({
        name: key,
        wave,
        nummer: n,
        file: platte.get(key) ?? null,
      });
    }
  }
  return eintraege;
}

function filter(eintraege, args) {
  let liste = eintraege;
  if (args.nur && args.nur.length > 0) {
    liste = liste.filter((e) => args.nur.includes(e.wave));
  }
  if (args.ab) {
    const idx = WAVE_ORDER.indexOf(args.ab);
    if (idx >= 0) liste = liste.filter((e) => WAVE_ORDER.indexOf(e.wave) >= idx);
  }
  return liste;
}

function dauer(ms) {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  const rest = Math.round(s - m * 60);
  return `${m} min ${rest} s`;
}

function letzteZeilen(text, anzahl = 12) {
  const lines = String(text ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  return lines.slice(-anzahl).join("\n");
}

const args = parseArgs(process.argv.slice(2));
const env = checkEnv();
const alle = discover();
const liste = filter(alle, args);

if (liste.length === 0) {
  console.log("Keine Wellen-Prüfskripte gefunden.");
  process.exit(1);
}

const wellenNamen = [...new Set(liste.map((e) => e.wave))];
console.log(
  `Wellen-Prüfung: ${liste.length} Skripte (${wellenNamen.join(", ")}) nacheinander.`,
);
console.log("");

const ergebnisse = [];
const startGesamt = Date.now();

for (const eintrag of liste) {
  const scriptPath = eintrag.file ? path.join(SCRIPTS_DIR, eintrag.file) : null;
  if (!scriptPath || !fs.existsSync(scriptPath)) {
    const ms = 0;
    console.log(`ROT  ${eintrag.name.padEnd(8)} ${dauer(ms)}  (Skript fehlt: scripts/${eintrag.name}-check.mjs)`);
    ergebnisse.push({
      name: eintrag.name,
      wave: eintrag.wave,
      ok: false,
      exitCode: null,
      ms,
      tail: "Skript fehlt",
      grund: "Skript fehlt",
    });
    continue;
  }

  const t0 = Date.now();
  const res = spawnSync(process.execPath, [`scripts/${eintrag.file}`], {
    cwd: ROOT,
    env,
    encoding: "utf8",
    timeout: 15 * 60 * 1000,
    maxBuffer: 16 * 1024 * 1024,
  });
  const ms = Date.now() - t0;
  const timedOut = Boolean(res.error && res.error.code === "ETIMEDOUT");
  const code = timedOut ? 124 : (res.status ?? 1);
  const ok = code === 0;
  const tail = letzteZeilen(`${res.stdout ?? ""}\n${res.stderr ?? ""}`);
  const grund = timedOut ? "Zeitüberschreitung (15 min)" : ok ? "" : `Exit ${code}`;

  console.log(`${ok ? "OK  " : "ROT "} ${eintrag.name.padEnd(8)} ${dauer(ms).padStart(9)}${ok ? "" : `  ${grund}`}`);
  if (!ok) {
    console.log("  ┌─ letzte Zeilen ─────────────────────────────────────────");
    for (const line of (tail || "(keine Ausgabe)").split("\n")) console.log(`  │ ${line}`);
    console.log("  └─────────────────────────────────────────────────────────");
    console.log(`  Einzeln: node scripts/${eintrag.file}`);
    console.log("");
  }

  ergebnisse.push({
    name: eintrag.name,
    wave: eintrag.wave,
    ok,
    exitCode: code,
    ms,
    tail,
    grund,
  });
}

const gesamtMs = Date.now() - startGesamt;
const rot = ergebnisse.filter((e) => !e.ok);

console.log("");
console.log("Übersicht");
console.log("Welle   gesamt   grün   rot   Zeit");
for (const wave of wellenNamen) {
  const w = ergebnisse.filter((e) => e.wave === wave);
  const grün = w.filter((e) => e.ok).length;
  const r = w.length - grün;
  const ms = w.reduce((sum, e) => sum + e.ms, 0);
  console.log(
    `${wave.padEnd(6)}  ${String(w.length).padStart(6)}  ${String(grün).padStart(5)}  ${String(r).padStart(4)}   ${dauer(ms)}`,
  );
}
console.log(
  `gesamt  ${String(ergebnisse.length).padStart(6)}  ${String(ergebnisse.length - rot.length).padStart(5)}  ${String(rot.length).padStart(4)}   ${dauer(gesamtMs)}`,
);

if (rot.length > 0) {
  console.log("");
  console.log(`Rot (${rot.length}):`);
  for (const e of rot) {
    const dir = e.grund ? ` – ${e.grund}` : "";
    console.log(`  - ${e.name}${dir}  (neu prüfen: node scripts/${e.name}-check.mjs)`);
  }
} else {
  console.log("");
  console.log("Alles grün.");
}

try {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(
    REPORT_FILE,
    JSON.stringify(
      {
        erstellt: new Date().toISOString(),
        filter: { nur: args.nur, ab: args.ab },
        gesamtMs,
        gesamt: ergebnisse.length,
        gruen: ergebnisse.length - rot.length,
        rot: rot.length,
        ergebnisse,
      },
      null,
      2,
    ),
  );
  console.log(`Bericht: screenshots/wellen/uebersicht.json`);
} catch {
  console.log("Hinweis: Bericht konnte nicht geschrieben werden.");
}

process.exit(rot.length > 0 ? 1 : 0);
