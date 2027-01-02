#!/usr/bin/env node
/**
 * W8 P5 / W9 P5 / W14 P4: Ein Befehl für alle Wellen-Prüfungen (W5 bis W13).
 *
 * Läuft alle `scripts/wN-pM-check.mjs` (W5: 1–13, W6: 1–12, W7: 1–5,
 * W8 und neuer: vorhandene p1..pN) und gibt eine gemeinsame Übersicht aus.
 *
 * Seit W9 laufen unabhängige Skripte parallel (begrenzte Nebenläufigkeit).
 * Seit W10 laufen auch die Skripte, die `public/sw.js` vorübergehend
 * umschreiben (w7-p5, w8-p3, w9-p2), parallel mit den anderen: sie halten um
 * ihr Schreibfenster die gemeinsame Sperre aus `scripts/lib/sw-sperre.mjs`.
 * Lange Skripte starten zuerst, damit die Wanduhr die längste Stufe ist.
 * Ist der Build veraltet oder eine feste DATABASE_URL gesetzt (dann teilen
 * sich die Skripte eine Datenbank), läuft alles seriell.
 *
 * Aufruf: npm run check:wellen
 *           node scripts/check-wellens.mjs [--nur w5,w7] [--ab w6]
 *                                         [--parallel 4] [--sequenziell]
 * Exit 0, wenn alles grün ist, sonst 1.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

import { startSharedCheck, waermePgTemplateVor, pgTemplateStatistik } from "./lib/tv-check-env.mjs";
import { leseLast, zaehleEigeneBurner, teileLast, klassifiziereLauf, leseMomentanLast, messeCpuLast, teileMomentan, zaehleRunnableBaum } from "./lib/lastmessung.mjs";
import { eigeneReserve, lastProbePunkt, lastProbeZusammenfassung } from "./lib/lastmessung.mjs";
import { bildcacheStatus, bildcacheSelbstprobe } from "./lib/bildcache.mjs";
import { fuehreBildcacheRotprobeAus } from "./lib/bildcache-rotprobe.mjs";
import { bildcacheProtokollEintrag, bildcacheTrendStatus, schreibeBildcacheProtokoll } from "./lib/bildcache-kurz.mjs";
import { hydrationTeilberichtAusErgebnis, hydrationSchwerlastEintrag, schreibeHydrationSchwerlastVerlauf } from "./lib/hydration-matrix.mjs";
import { fortschrittArchivZusammenfassung, schreibeFortschrittArchivVerlauf, navigationsRetryText } from "./lib/w9p2-offline.mjs";
import { messeLockHeartbeat, lockHeartbeatKurz, lockHeartbeatVerlaufEintrag, schreibeLockHeartbeatVerlauf } from "./lib/lock-heartbeat.mjs";
import { leseLetztenAbschluss } from "./lib/burner-start.mjs";
import { bewerteVerwerfen } from "./lib/verwerfen.mjs";
import { SKRIPT_ZEITLIMIT_STANDARD_MS, zeitlimitMs, zeitlimitText } from "./lib/skript-limit.mjs";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const REPORT_DIR = path.join(ROOT, "screenshots", "wellen");
const REPORT_FILE = path.join(REPORT_DIR, "uebersicht.json");
const STARTZEITEN_FILE = path.join(REPORT_DIR, "startzeiten.json");
const KOSTEN_LOG = path.join(os.tmpdir(), `hausboard-kosten-${process.pid}-${Date.now()}.jsonl`);

/** Pflichtumfang je Welle; W8 und W9 werden dynamisch ergänzt (was da ist). */
const PFLICHT = {
  w5: 13,
  w6: 12,
  w7: 5,
};
// Wellen ohne feste Pflichtliste (W8 und neuer) werden dynamisch ergänzt.
const DYNAMISCH = new Set(["w8", "w9"]);

const STANDARD_PARALLEL = 4;
// W32 P2: Gesamtzeit je Skript begrenzen (Standard 6 min statt 15 min).
const SKRIPT_TIMEOUT_MS = zeitlimitMs(process.env.HAUSBOARD_SKRIPT_TIMEOUT_MS, SKRIPT_ZEITLIMIT_STANDARD_MS);
const SKRIPT_TIMEOUT_TEXT = zeitlimitText(SKRIPT_TIMEOUT_MS);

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
  const out = { nur: null, ab: null, parallel: STANDARD_PARALLEL, sequenziell: false, uhr: null, queueE2e: false, queueE2eKurz: false, schwerlast: false };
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
    } else if (arg === "--parallel" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 1) out.parallel = Math.min(n, 8);
      i += 1;
    } else if (arg.startsWith("--parallel=")) {
      const n = Number(arg.slice("--parallel=".length));
      if (Number.isInteger(n) && n >= 1) out.parallel = Math.min(n, 8);
    } else if (arg === "--sequenziell") {
      out.sequenziell = true;
    } else if (arg === "--queue-e2e") {
      out.queueE2e = true;
    } else if (arg === "--queue-e2e-kurz") {
      out.queueE2e = true;
      out.queueE2eKurz = true;
    } else if (arg === "--schwerlast") {
      out.schwerlast = true;
    } else if (arg === "--uhr" && argv[i + 1]) {
      if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(argv[i + 1])) out.uhr = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--uhr=")) {
      const wert = arg.slice("--uhr=".length);
      if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(wert)) out.uhr = wert;
    }
  }
  if (process.env.HAUSBOARD_QUEUE_E2E === "1") out.queueE2e = true;
  if (process.env.HAUSBOARD_QUEUE_E2E_KURZ === "1") {
    out.queueE2e = true;
    out.queueE2eKurz = true;
  }
  if (process.env.CHECK_WELLEN_PARALLEL) {
    const n = Number(process.env.CHECK_WELLEN_PARALLEL);
    if (Number.isInteger(n) && n >= 1) out.parallel = Math.min(n, 8);
  }
  if (process.env.HAUSBOARD_CHECK_SCHWERLAST === "1" || process.env.CHECK_WELLENS_SCHWERLAST === "1") out.schwerlast = true;
  return out;
}

// W14 P4: Wellen dynamisch aus den vorhandenen Skripten ableiten (w5 … w9, w10, w13 …).
function wellenReihenfolge() {
  const namen = new Set([...Object.keys(PFLICHT), ...DYNAMISCH]);
  const vorhanden = fs.existsSync(SCRIPTS_DIR) ? fs.readdirSync(SCRIPTS_DIR) : [];
  for (const name of vorhanden) {
    const m = /^(w\d+)-p\d+(?:-[a-z0-9-]+)?-check\.mjs$/.exec(name);
    // W14: alte W4-Skripte (Restbestand) laufen nicht im Wellenlauf mit.
    if (m && Number(m[1].slice(1)) >= 8) namen.add(m[1]);
  }
  return [...namen].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}
const WAVE_ORDER = wellenReihenfolge();

function discover() {
  const vorhanden = fs.existsSync(SCRIPTS_DIR) ? fs.readdirSync(SCRIPTS_DIR) : [];
  const platte = new Map(); // "w5-p1" -> Dateiname
  for (const name of vorhanden) {
    const m = /^(w\d+)-p(\d+)(?:-[a-z0-9-]+)?-check\.mjs$/.exec(name);
    if (m && Number(m[1].slice(1)) >= 5) platte.set(`${m[1]}-p${Number(m[2])}`, name);
  }
  const eintraege = [];
  for (const wave of WAVE_ORDER) {
    if (!(wave in PFLICHT)) {
      // W8 und neuer: nur wirklich vorhandene Skripte aufnehmen, nach Punkt sortiert.
      // Punkte, die in einer anderen Datei geprüft werden (z. B. W9 P3 in w8-p4),
      // erscheinen nicht als Lücke.
      const nummern = [];
      for (const key of platte.keys()) {
        const m = new RegExp(`^${wave}-p(\\d+)$`).exec(key);
        if (m) nummern.push(Number(m[1]));
      }
      nummern.sort((a, b) => a - b);
      for (const n of nummern) {
        const key = `${wave}-p${n}`;
        eintraege.push({ name: key, wave, nummer: n, file: platte.get(key) ?? null });
      }
      continue;
    }
    const max = PFLICHT[wave] ?? 0;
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

/**
 * Skripte, die `public/sw.js` vorübergehend umschreiben. Sie dürfen seit W10
 * parallel laufen, weil sie ihr Schreibfenster mit `mitSwSperre` schützen;
 * die Erkennung dient der Kennzeichnung im Bericht und der Startreihenfolge.
 */
function schreibtServiceWorker(scriptPath) {
  try {
    const text = fs.readFileSync(scriptPath, "utf8");
    return /swPath/.test(text) && /writeFileSync\s*\(\s*swPath/.test(text);
  } catch {
    return false;
  }
}

/** Gleiche Bedingung wie needsBuild() im Harness: .next muss frisch sein. */
function newestMtime(dir) {
  let newest = 0;
  if (!fs.existsSync(dir)) return newest;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        try {
          const m = fs.statSync(full).mtimeMs;
          if (m > newest) newest = m;
        } catch {
          // Datei kann sich gerade ändern.
        }
      }
    }
  }
  return newest;
}

function buildIstAktuell() {
  const buildId = path.join(ROOT, ".next", "BUILD_ID");
  if (!fs.existsSync(buildId)) return false;
  const builtAt = fs.statSync(buildId).mtimeMs;
  for (const rel of ["package.json", "next.config.ts", "tsconfig.json", "prisma/schema.prisma"]) {
    const file = path.join(ROOT, rel);
    if (fs.existsSync(file) && fs.statSync(file).mtimeMs > builtAt) return false;
  }
  for (const dir of ["app", "components", "lib", "prisma"]) {
    if (newestMtime(path.join(ROOT, dir)) > builtAt) return false;
  }
  return true;
}

/** Heutiges Datum in Berlin, zur gewünschten Stunde/Minute als ISO in UTC. */
function berlinUhrIso(uhr) {
  const [stunde, minute] = uhr.split(":").map(Number);
  const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const [jahr, monat, tagNr] = tag.split("-").map(Number);
  const soll = Date.UTC(jahr, monat - 1, tagNr, stunde, minute, 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  let schaetzung = soll;
  for (let i = 0; i < 3; i += 1) {
    const p = Object.fromEntries(fmt.formatToParts(new Date(schaetzung)).map((x) => [x.type, x.value]));
    const stundeZeigt = Number(p.hour) === 24 ? 0 : Number(p.hour);
    const angezeigt = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), stundeZeigt, Number(p.minute));
    schaetzung += soll - angezeigt;
  }
  return new Date(schaetzung).toISOString();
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

const MAX_AUSGABE = 16 * 1024 * 1024;
/** W41 P5: Retry-Diagnosezeile aus der Ausgabe von w9-p2 lesen. */
function leseW9p2Retries(text) {
  const m = /^W9P2_RETRY_DIAGNOSE (.+)$/m.exec(String(text ?? ""));
  if (!m) return [];
  try {
    const liste = JSON.parse(m[1]);
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}
const aktiveKinder = new Set();
let sofortAbbruch = false;
let sofortAbbruchMs = 0;

/** Startet ein Skript asynchron, puffert stdout/stderr und liefert das Ergebnis. */
function laufeSkript(eintrag, env) {
  return new Promise((resolve) => {
    const file = `scripts/${eintrag.file}`;
    const t0 = Date.now();
    const child = spawn(process.execPath, [file], {
      cwd: ROOT,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    aktiveKinder.add(child);
    let stdout = "";
    let stderr = "";
    let abgeschnitten = false;
    const sammle = (buf, istFehler) => {
      const text = buf.toString("utf8");
      if (istFehler) {
        stderr += text;
        if (stderr.length > MAX_AUSGABE) {
          stderr = stderr.slice(-MAX_AUSGABE);
          abgeschnitten = true;
        }
      } else {
        stdout += text;
        if (stdout.length > MAX_AUSGABE) {
          stdout = stdout.slice(-MAX_AUSGABE);
          abgeschnitten = true;
        }
      }
    };
    child.stdout.on("data", (b) => sammle(b, false));
    child.stderr.on("data", (b) => sammle(b, true));
    let zeitUeberschritten = false;
    const timer = setTimeout(() => {
      zeitUeberschritten = true;
      try {
        child.kill("SIGKILL");
      } catch {
        // Schon beendet.
      }
    }, SKRIPT_TIMEOUT_MS);
    child.on("error", (error) => {
      clearTimeout(timer);
      aktiveKinder.delete(child);
      resolve({
        ms: Date.now() - t0,
        code: 1,
        timedOut: false,
        tail: letzteZeilen(`${stdout}\n${stderr || String(error?.message ?? error)}`),
        abgeschnitten,
        retryDiagnose: leseW9p2Retries(stdout),
      });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      aktiveKinder.delete(child);
      resolve({
        ms: Date.now() - t0,
        code: zeitUeberschritten ? 124 : (code ?? 1),
        timedOut: zeitUeberschritten,
        tail: letzteZeilen(`${stdout}\n${stderr}${abgeschnitten ? "\n(Ausgabe gekürzt)" : ""}`),
        abgeschnitten,
        retryDiagnose: leseW9p2Retries(stdout),
      });
    });
  });
}

/**
 * W17 P4: Startreihenfolge aus gemessenen Laufzeiten statt fester Gewichte.
 * Quelle ist screenshots/wellen/startzeiten.json (gleitender Mittelwert der
 * letzten Läufe, nach jedem Lauf automatisch fortgeschrieben). Fehlt die
 * Datei, dient der letzte Bericht uebersicht.json als Messquelle; ist auch der
 * leer, starten noch nie gemessene Skripte in Planreihenfolge (Gewicht 0).
 */
function ladeGemesseneZeiten() {
  const zeiten = new Map();
  try {
    const roh = JSON.parse(fs.readFileSync(STARTZEITEN_FILE, "utf8"));
    for (const [name, wert] of Object.entries(roh?.eintraege ?? {})) {
      const mittelMsNormiert = Number(wert?.mittelMsNormiert ?? 0);
      const mittelMs = Number(wert?.mittelMs ?? wert?.ms ?? 0);
      const last = wert?.last == null ? null : Number(wert.last);
      if (Number.isFinite(mittelMsNormiert) && mittelMsNormiert > 0) {
        zeiten.set(name, { mittelMs, mittelMsNormiert, last });
      } else if (Number.isFinite(mittelMs) && mittelMs > 0) {
        zeiten.set(name, { mittelMs, mittelMsNormiert: null, last });
      }
    }
  } catch {
    // Noch keine Startzeiten-Datei: unten der letzte Bericht.
  }
  if (zeiten.size === 0) {
    try {
      const roh = JSON.parse(fs.readFileSync(REPORT_FILE, "utf8"));
      for (const e of roh?.ergebnisse ?? []) {
        const ms = Number(e?.ms ?? 0);
        if (Number.isFinite(ms) && ms > 0) zeiten.set(e.name, { mittelMs: ms, mittelMsNormiert: null, last: null });
      }
    } catch {
      // Auch kein Bericht: Planreihenfolge.
    }
  }
  return zeiten;
}

const gemesseneZeiten = ladeGemesseneZeiten();

function startGewicht(eintrag) {
  const wert = gemesseneZeiten.get(eintrag.name);
  if (!wert) return 0;
  // W18 P4: lastnormiert hat Vorrang vor der rohen Zeit.
  return Number(wert.mittelMsNormiert ?? wert.mittelMs ?? 0) || 0;
}

/** W19 P1: Gesamtlast in eigene Burnerlast und Fremdlast aufteilen. */
function lastBericht(vorher, nachher, eigenVorher, eigenNachher, momentanVorher = 0, momentanNachher = 0, runnableVorher = 0, runnableNachher = 0) {
  const a = teileLast(vorher, eigenVorher);
  const b = teileLast(nachher, eigenNachher);
  // W20 P3: Lastart aus der Momentanlast (laufbereite Prozesse), nicht aus loadavg 1 min.
  const m = teileMomentan(momentanVorher, eigenVorher);
  const n = teileMomentan(momentanNachher, eigeneNachher ?? eigenNachher);
  const art = m.art !== "lastarm" ? m.art : n.art;
  return {
    vorher: Number(vorher.toFixed(2)),
    nachher: Number(nachher.toFixed(2)),
    eigenVorher: Number(a.eigen.toFixed(2)),
    eigenNachher: Number(b.eigen.toFixed(2)),
    fremdVorher: a.fremd,
    fremdNachher: b.fremd,
    momentanVorher: m.gesamt,
    momentanNachher: n.gesamt,
    momentanEigenVorher: m.eigen,
    momentanEigenNachher: n.eigen,
    momentanFremdVorher: m.fremd,
    momentanFremdNachher: n.fremd,
    momentanArtVorher: m.art,
    momentanArtNachher: n.art,
    runnableVorher,
    runnableNachher,
    artVorher: m.art,
    artNachher: n.art,
    art,
    artMittel: klassifiziereLauf(vorher, nachher, eigenVorher, eigeneNachher),
  };
}

/** Schreibt die aktuelle Messung als gleitenden Mittelwert für den nächsten Lauf fort. */
function schreibeStartzeiten(ergebnisse, lastVorher, lastNachher, eigeneVorher = 0, eigeneNachher = 0, momentanVorher = 0, momentanNachher = 0) {
  let alt = {};
  try {
    alt = JSON.parse(fs.readFileSync(STARTZEITEN_FILE, "utf8"))?.eintraege ?? {};
  } catch {
    alt = {};
  }
  const last = Number(((lastVorher + lastNachher) / 2).toFixed(2));
  const lastFuerNorm = Math.max(0.1, last || 1);
  const lastEigen = Number(((eigeneVorher + eigeneNachher) / 2).toFixed(2));
  const lastFremd = Number(Math.max(0, last - lastEigen).toFixed(2));
  const mArt = teileMomentan(momentanVorher, eigeneVorher).art;
  const nArt = teileMomentan(momentanNachher, eigeneNachher).art;
  const lastArt = mArt !== "lastarm" ? mArt : nArt;
  const stand = new Date().toISOString();
  const neu = {};
  // W18 P4: Bestehende Einträge ohne Normierung einmal mit der aktuellen Last initialisieren.
  for (const [name, wert] of Object.entries(alt)) {
    if (!wert || typeof wert !== "object") continue;
    const mittelMs = Math.round(Number(wert.mittelMs ?? wert.ms ?? 0));
    if (!(mittelMs > 0)) continue;
    neu[name] = {
      ...wert,
      mittelMs,
      mittelMsNormiert:
        Number(wert.mittelMsNormiert) > 0 ? Math.round(Number(wert.mittelMsNormiert)) : Math.round(mittelMs / lastFuerNorm),
      last: wert.last ?? last,
      lastVorher: wert.lastVorher ?? last,
      lastNachher: wert.lastNachher ?? last,
      lastEigen: wert.lastEigen ?? lastEigen,
      lastFremd: wert.lastFremd ?? lastFremd,
      lastArt: wert.lastArt ?? lastArt,
      laeufe: Number(wert.laeufe) || 0,
    };
  }
  for (const e of ergebnisse) {
    if (!e || !Number.isFinite(e.ms) || e.ms <= 0) continue;
    const vorher = neu[e.name];
    const mittelMs = vorher?.mittelMs
      ? Math.round(Number(vorher.mittelMs) * 0.5 + e.ms * 0.5)
      : Math.round(e.ms);
    const normiertMs = Math.round(e.ms / lastFuerNorm);
    const mittelMsNormiert =
      Number(vorher?.mittelMsNormiert) > 0
        ? Math.round(Number(vorher.mittelMsNormiert) * 0.5 + normiertMs * 0.5)
        : normiertMs;
    neu[e.name] = {
      mittelMs,
      mittelMsNormiert,
      letzterMs: Math.round(e.ms),
      normiertMs,
      last,
      lastVorher: Number(lastVorher.toFixed(2)),
      lastNachher: Number(lastNachher.toFixed(2)),
      lastEigen,
      lastFremd,
      lastArt,
      laeufe: (Number(vorher?.laeufe) || 0) + 1,
      stand,
    };
  }
  try {
    fs.writeFileSync(
      STARTZEITEN_FILE,
      JSON.stringify(
        {
          hinweis:
            "W18 P4: gemessene Laufzeiten für die Startreihenfolge; mittelMs ist der gleitende Mittelwert aus laeufe Läufen (0,5 alt + 0,5 neu), mittelMsNormiert = gemessene Zeit geteilt durch die VM-Last (Mittel aus Last vorher/nachher). Das Startgewicht nutzt mittelMsNormiert, sonst mittelMs. Wird von scripts/check-wellens.mjs automatisch fortgeschrieben.",
          eintraege: neu,
        },
        null,
        2,
      ),
    );
  } catch {
    // Fehlt der Ordner, bleibt die Reihenfolge für diesen Lauf wie geladen.
  }
}

/** W18 P2: Kostenzeilen aus dem Browser-Vorlauf zusammenfassen. */
function leseKosten(datei) {
  const out = {
    modus: "",
    browserMs: 0,
    browserAufrufe: 0,
    kontextMs: 0,
    kontexte: 0,
    seiten: 0,
    screenshotMs: 0,
    screenshots: 0,
    kopien: 0,
    trefferfehler: 0,
    kopienJeSkript: {},
    jeSkript: [],
  };
  try {
    const zeilen = fs.readFileSync(datei, "utf8").split("\n").filter(Boolean);
    for (const zeile of zeilen) {
      const e = JSON.parse(zeile);
      if (!e || typeof e !== "object") continue;
      out.browserMs += Number(e.browserMs) || 0;
      out.browserAufrufe += Number(e.browserAufrufe) || 0;
      out.kontextMs += Number(e.kontextMs) || 0;
      out.kontexte += Number(e.kontexte) || 0;
      out.seiten += Number(e.seiten) || 0;
      out.screenshotMs += Number(e.screenshotMs) || 0;
      out.screenshots += Number(e.screenshots) || 0;
      out.kopien += Number(e.kopien) || 0;
      out.trefferfehler += Number(e.trefferfehler) || 0;
      if (Number(e.kopien) > 0 || Number(e.trefferfehler) > 0) {
        out.kopienJeSkript[e.script] = { kopien: Number(e.kopien) || 0, trefferfehler: Number(e.trefferfehler) || 0 };
      }
      if (e.modus === "geteilt") out.modus = "geteilt";
      else if (!out.modus && e.modus) out.modus = e.modus;
      out.jeSkript.push({
        script: e.script,
        modus: e.modus,
        browserS: Number(((Number(e.browserMs) || 0) / 1000).toFixed(2)),
        browserAufrufe: Number(e.browserAufrufe) || 0,
        kontextS: Number(((Number(e.kontextMs) || 0) / 1000).toFixed(2)),
        kontexte: Number(e.kontexte) || 0,
        screenshotS: Number(((Number(e.screenshotMs) || 0) / 1000).toFixed(2)),
        screenshots: Number(e.screenshots) || 0,
        kopien: Number(e.kopien) || 0,
        trefferfehler: Number(e.trefferfehler) || 0,
      });
    }
  } catch {
    // Keine Kostenzeilen: leere Summen.
  }
  try {
    fs.unlinkSync(datei);
  } catch {
    // egal
  }
  for (const key of ["browserMs", "kontextMs", "screenshotMs"]) out[key] = Math.round(out[key]);
  return out;
}

function fehlenderEintrag(eintrag) {
  return {
    name: eintrag.name,
    wave: eintrag.wave,
    nummer: eintrag.nummer,
    ok: false,
    exitCode: null,
    ms: 0,
    s: 0,
    gruppe: "—",
    tail: "Skript fehlt",
    grund: "Skript fehlt",
  };
}

const args = parseArgs(process.argv.slice(2));
// W18 P5: Pflichtschritt vor Veröffentlichungen. Die Messkarte wird vor jedem
// Prüflauf geprüft; ein inkonsistenter Stand bricht sofort ab. Es wird nichts
// eingetragen (G1–G10 am iPhone bleibt bei Nico).
{
  const messkarte = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, "check-geraetemessungen.mjs")], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
    timeout: 60000,
  });
  if (messkarte.status !== 0) {
    console.error("Messkarte (messkarte:pruefen) ist rot – Prüflauf abgebrochen.");
    const ausgabe = `${messkarte.stdout ?? ""}${messkarte.stderr ?? ""}`.trim();
    if (ausgabe) console.error(ausgabe);
    if (messkarte.error) console.error(String(messkarte.error.message ?? messkarte.error));
    process.exit(1);
  }
  const letzte = (messkarte.stdout ?? "").trim().split("\n").filter(Boolean).slice(-1)[0] ?? "ok";
  console.log(`Messkarte: ${letzte}`);
}
const env = checkEnv();
const alle = discover();
const liste = filter(alle, args);

if (liste.length === 0) {
  console.log("Keine Wellen-Prüfskripte gefunden.");
  process.exit(1);
}

// Prüfplan: je Skript Datei, Gruppe und Ergebnisplatz.
const plan = liste.map((eintrag, index) => {
  const scriptPath = eintrag.file ? path.join(SCRIPTS_DIR, eintrag.file) : null;
  const vorhanden = Boolean(scriptPath && fs.existsSync(scriptPath));
  const sw = vorhanden && schreibtServiceWorker(scriptPath);
  return { eintrag, index, scriptPath, vorhanden, gruppe: sw ? "sw" : "parallel" };
});

const geteilteDb = Boolean(process.env.DATABASE_URL || process.env.TV_CHECK_DATABASE_URL);
const buildAktuell = buildIstAktuell();
// W15 P3: Der eigene gemeinsame Prüfserver/Datenbank zwingt nicht mehr zur
// Reihenfolge; nur eine vom Nutzer gesetzte Datenbank oder ein alter Build tun das.
const buildSequenziell = args.sequenziell || (!process.env.HAUSBOARD_SHARED_CHECK && geteilteDb) || !buildAktuell;
const sequenziell = buildSequenziell;
const nebenlaeufigkeit = sequenziell ? 1 : args.parallel;

const wellenNamen = [...new Set(liste.map((e) => e.wave))];
let modusText;
if (sequenziell) {
  const grund = args.sequenziell
    ? "sequenziell auf Wunsch"
    : geteilteDb
      ? "sequenziell, weil DATABASE_URL gesetzt ist (gemeinsame Datenbank)"
      : "sequenziell, weil der Build veraltet ist (einmal neu bauen, kein paralleles Bauen)";
  modusText = `nacheinander (${grund})`;
} else {
  modusText = `parallel, bis ${nebenlaeufigkeit} übrige Skripte, alle parallel, SW-Skripte mit eigener sw.js-Kopie`;
}
console.log(`Wellen-Prüfung: ${liste.length} Skripte (${wellenNamen.join(", ")}) ${modusText}.`);
if (args.uhr) {
  console.log(`Playwright-Uhr: ${args.uhr} Berlin (${berlinUhrIso(args.uhr)}), Nachtmodus im Testmodus auf auto.`);
}
console.log("");

const ergebnisse = new Array(liste.length).fill(null);
let queueE2e = null;
let dbTemplateVor = null;
let startreihenfolge = [];
let geteilterBrowserStartMs = 0;
const startGesamt = Date.now();
const lastVorher = leseLast();
const eigeneVorher = zaehleEigeneBurner();
const runnableVorher = leseMomentanLast();
// W21 P3: Momentanlast als CPU-Zeitvergleich ueber 100 ms (/proc/stat).
const momentanVorher = messeCpuLast();

// W25 P1: Lastprotokoll waehrend des Laufs, alle 10 s (per Umgebung kuerzer).
const PROBE_MS = Number(process.env.HAUSBOARD_LAST_PROBE_MS) > 0 ? Math.max(100, Number(process.env.HAUSBOARD_LAST_PROBE_MS)) : 10000;
const lastProben = [];
let eigeneReserveStand = eigeneVorher;
function nimmLastProbe() {
  // W28 P2: Eigene Pruefserver-/Browser-Prozesse (Nachfahren dieses Prozesses)
  // getrennt ausweisen und nicht als fremde Momentanlast zaehlen.
  // W37 P4: Eigene Burnerlast klingt in der 1-min-Last nach, auch wenn die
  // eigenen Burner schon beendet sind; Reserve verhindert falsches Verwerfen.
  const runnable = leseMomentanLast();
  const harness = zaehleRunnableBaum(process.pid);
  const gesamt = leseLast();
  const eigeneAktuell = zaehleEigeneBurner();
  eigeneReserveStand = eigeneReserve(eigeneReserveStand, eigeneAktuell);
  const effektivEigen = Math.max(eigeneAktuell, Math.min(gesamt, eigeneReserveStand));
  lastProben.push(lastProbePunkt(Date.now() - startGesamt, gesamt, effektivEigen, runnable, harness));
  // W27 P2: Neu verworfen -> laufende Pruefskripte sofort beenden.
  if (!sofortAbbruch && bewerteVerwerfen(lastProben).verworfen) {
    sofortAbbruch = true;
    sofortAbbruchMs = Date.now() - startGesamt;
    for (const kind of aktiveKinder) {
      try {
        kind.kill("SIGKILL");
      } catch {
        // Schon beendet.
      }
    }
  }
}
nimmLastProbe();
const lastProbeTimer = setInterval(nimmLastProbe, PROBE_MS);
lastProbeTimer.unref?.();

function berichteErgebnis(eintrag, index, gruppe, res) {
  const ok = res.code === 0;
  const grund = res.timedOut ? `Zeitüberschreitung (${SKRIPT_TIMEOUT_TEXT})` : ok ? "" : `Exit ${res.code}`;
  ergebnisse[index] = {
    name: eintrag.name,
    datei: eintrag.file ?? `${eintrag.name}-check.mjs`,
    wave: eintrag.wave,
    nummer: eintrag.nummer,
    ok,
    exitCode: res.code,
    ms: res.ms,
    s: Number((res.ms / 1000).toFixed(2)),
    gruppe,
    tail: res.tail,
    grund,
    ...(Array.isArray(res.retryDiagnose) && res.retryDiagnose.length > 0 ? { navigationsRetries: res.retryDiagnose } : {}),
  };
}

async function main() {
  let shared = null;
  let sharedBrowser = null;
  const skriptEnv = { ...env };
  // W18 P2: Gemeinsamer Browser und Kostenmessung für alle Prüfskripte.
  // Der Vorlauf ist für Skripte ohne Playwright wirkungslos (nur ein Datei-Blick).
  try {
    fs.rmSync(KOSTEN_LOG, { force: true });
  } catch {
    // egal
  }
  skriptEnv.HAUSBOARD_KOSTEN_LOG = KOSTEN_LOG;
  skriptEnv.HAUSBOARD_BILD_CACHE = path.join(REPORT_DIR, ".bildcache");
  const browserVorlauf = pathToFileURL(path.join(SCRIPTS_DIR, "lib", "pruef-browser-vorlauf.mjs")).href;
  const bisherigeOptionen = skriptEnv.NODE_OPTIONS ? `${skriptEnv.NODE_OPTIONS} ` : "";
  skriptEnv.NODE_OPTIONS = `${bisherigeOptionen}--import=${browserVorlauf}`.trim();
  if (args.uhr) {
    const iso = berlinUhrIso(args.uhr);
    skriptEnv.HAUSBOARD_PRUEF_UHR = args.uhr;
    skriptEnv.HAUSBOARD_PRUEF_UHR_ISO = iso;
    const vorlauf = pathToFileURL(path.join(SCRIPTS_DIR, "lib", "pruef-uhr-vorlauf.mjs")).href;
    const bisher = skriptEnv.NODE_OPTIONS ? `${skriptEnv.NODE_OPTIONS} ` : "";
    if (!bisher.includes(vorlauf)) skriptEnv.NODE_OPTIONS = `${bisher}--import=${vorlauf}`.trim();
  }
  // W29 P3: DB-Template vor dem Spawn vorwaermen, damit auch der kalte erste
  // Lauf den Queue-E2E-Vorlauf unter 5 s haelt.
  try {
    const vor = await waermePgTemplateVor();
    dbTemplateVor = { gebaut: vor.gebaut, ms: vor.ms, cacheDir: vor.cacheDir };
    console.log(
      `DB-Template ${vor.gebaut ? "gebaut (Cache-Miss)" : "Treffer (Cache-Hit)"} in ${(vor.ms / 1000).toFixed(2)} s, Cache ${vor.cacheDir}.`,
    );
  } catch (error) {
    dbTemplateVor = { fehler: String(error?.message ?? error).split("\n")[0], cacheDir: pgTemplateStatistik().cacheDir };
    console.log(`DB-Template nicht vorgewaermt (${dbTemplateVor.fehler}).`);
  }
  if (!sequenziell) {
    // W28 P4: Kurzer Queue-E2E nutzt den gemeinsamen Pruefserver/SW-Proxy mit
    // 800-ms-Lease; DB und Server werden nur einmal gestartet.
    if (args.queueE2e && args.queueE2eKurz) {
      skriptEnv.HAUSBOARD_QUEUE_LEASE_MS = "800";
      process.env.HAUSBOARD_QUEUE_LEASE_MS = "800";
    }
    try {
      shared = await startSharedCheck();
      Object.assign(skriptEnv, shared.env);
      env.BASE = shared.base;
      process.env.HAUSBOARD_SHARED_CHECK = "1";
      console.log(
        `Gemeinsame Ressourcen: DB in ${(shared.timings.dbMs / 1000).toFixed(1)} s, Server in ${(shared.timings.serverMs / 1000).toFixed(1)} s, ${shared.base}`,
      );
      console.log("");
      process.once("SIGINT", async () => {
        await sharedBrowser?.close().catch(() => undefined);
        await shared?.cleanup();
        process.exit(130);
      });
    } catch (error) {
      console.log(`Gemeinsame Ressourcen nicht verfügbar (${String(error?.message ?? error).split("\n")[0]}); jedes Skript startet selbst.`);
      shared = null;
    }
    if (sofortAbbruch) {
      if (shared) await shared.cleanup();
      return;
    }
    if (process.env.HAUSBOARD_BROWSER_TEILEN !== "0") {
      try {
        const { chromium } = await import("playwright");
        const t0 = Date.now();
        sharedBrowser = await chromium.launchServer({
          headless: true,
          args: ["--no-sandbox", "--disable-dev-shm-usage"],
          env: { ...env },
        });
        geteilterBrowserStartMs = Date.now() - t0;
        skriptEnv.HAUSBOARD_BROWSER_WS = sharedBrowser.wsEndpoint();
        console.log(`Gemeinsamer Browser: 1 Start in ${(geteilterBrowserStartMs / 1000).toFixed(1)} s.`);
        console.log("");
      } catch (error) {
        console.log(`Gemeinsamer Browser nicht verfügbar (${String(error?.message ?? error).split("\n")[0]}); jedes Skript startet selbst.`);
        sharedBrowser = null;
      }
    }
  }
  if (args.queueE2e) {
    const kurz = args.queueE2eKurz;
    console.log(`Queue-E2E-Vorlauf (echter Halter, ${kurz ? "kurz: 0,8 s Lease / 0,6 s Haltezeit, Ziel unter 5 s E2E" : "max. 45 s Haltezeit"}) …`);
    const qDatei = path.join(REPORT_DIR, "w24-p3.json");
    try {
      fs.rmSync(qDatei, { force: true });
    } catch {
      // egal
    }
    const qEnv = { ...skriptEnv, ...(kurz ? { HAUSBOARD_QUEUE_E2E_KURZ: "1" } : {}) };
    if (shared) {
      qEnv.HAUSBOARD_QUEUE_SHARED = "1";
      qEnv.BASE = shared.base;
      qEnv.SW_BASE = shared.swBase;
      qEnv.HAUSBOARD_SHARED_DB_MS = String(shared.timings.dbMs);
      qEnv.HAUSBOARD_SHARED_SERVER_MS = String(shared.timings.serverMs);
    }
    const t0 = Date.now();
    // W28 P4: asynchron starten, damit der gemeinsame SW-Proxy im selben
    // Prozess waehrend des Queue-E2E weiter antworten kann.
    const lauf = await new Promise((resolve) => {
      const child = spawn(process.execPath, [path.join(SCRIPTS_DIR, "warteschlange-e2e-check.mjs")], {
        cwd: ROOT,
        env: qEnv,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      child.stdout.on("data", (d) => (stdout += String(d)));
      child.stderr.on("data", (d) => (stderr += String(d)));
      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          // Schon beendet.
        }
      }, kurz ? 120000 : 180000);
      const fertig = (status) => {
        clearTimeout(timer);
        resolve({ status, stdout, stderr: timedOut ? `${stderr}\nQueue-E2E Zeitlimit ueberschritten.` : stderr });
      };
      child.on("error", (error) => fertig(null));
      child.on("close", (code) => fertig(timedOut ? null : code));
    });
    const ms = Date.now() - t0;
    const ausgabe = `${lauf.stdout ?? ""}${lauf.stderr ?? ""}`.trim();
    let qBericht = null;
    try {
      qBericht = JSON.parse(fs.readFileSync(qDatei, "utf8"));
    } catch {
      qBericht = null;
    }
    const zielErreicht = qBericht?.zielErreicht ?? null;
    queueE2e = {
      ok: lauf.status === 0 && (!kurz || zielErreicht !== false),
      status: lauf.status,
      modus: kurz ? "kurz" : "lang",
      ms,
      s: Number((ms / 1000).toFixed(2)),
      e2eMs: qBericht?.e2eMs ?? null,
      e2eS: Number.isFinite(Number(qBericht?.e2eMs)) ? Number((Number(qBericht.e2eMs) / 1000).toFixed(2)) : null,
      vorlaufMs: qBericht?.vorlaufMs ?? null,
      dbMs: qBericht?.dbMs ?? null,
      serverMs: qBericht?.serverMs ?? null,
      browserMs: qBericht?.browserMs ?? null,
      geteilt: Boolean(qBericht?.geteilt),
      sharedStartMs:
        qBericht?.geteilt === true ? Number(qBericht.dbMs || 0) + Number(qBericht.serverMs || 0) : null,
      zielMs: qBericht?.zielMs ?? null,
      zielErreicht,
      tail: ausgabe.split("\n").slice(-4).join("\n"),
    };
    console.log(
      `Queue-E2E: ${queueE2e.ok ? "grün" : "rot"} in ${(ms / 1000).toFixed(1)} s` +
        (queueE2e.e2eMs != null
          ? ` (E2E ${queueE2e.e2eS} s, Vorlauf ${(Number(queueE2e.vorlaufMs) / 1000).toFixed(1)} s` +
            (queueE2e.geteilt
              ? `, geteilter Server: DB ${(Number(queueE2e.dbMs) / 1000).toFixed(1)} s + Server ${(Number(queueE2e.serverMs) / 1000).toFixed(1)} s`
              : `, DB ${(Number(queueE2e.dbMs) / 1000).toFixed(1)} s, Server ${(Number(queueE2e.serverMs) / 1000).toFixed(1)} s`) +
            `, Browser ${(Number(queueE2e.browserMs) / 1000).toFixed(1)} s)`
          : "") +
        ".",
    );
    console.log("");
  }
  if (sofortAbbruch) {
    if (sharedBrowser) await sharedBrowser.close().catch(() => undefined);
    if (shared) await shared.cleanup();
    return;
  }
  const kindEnv = (p) => {
    const e = { ...skriptEnv };
    // W16 P3: SW-Skripte nutzen den gemeinsamen SW-Proxy (SW_BASE) mit eigener
    // sw.js-Kopie je Lauf; kein eigener Next-Server mehr.
    if (p.gruppe === "sw") delete e.BASE;
    return e;
  };
  // Fehlende Skripte sofort als rot vormerken.
  const offen = [];
  for (const p of plan) {
    if (!p.vorhanden) {
      ergebnisse[p.index] = fehlenderEintrag(p.eintrag);
    } else {
      offen.push(p);
    }
  }

  if (sequenziell) {
    for (const p of offen) {
      if (sofortAbbruch) break;
      const res = await laufeSkript(p.eintrag, kindEnv(p));
      berichteErgebnis(p.eintrag, p.index, "sequenziell", res);
    }
    return;
  }

  // Zwei Stränge, die gleichzeitig starten:
  //  - SW-Strang: alle Skripte, die public/sw.js umschreiben, starten sofort
  //    zusammen. Ihre Schreibfenster schützt `mitSwSperre` (scripts/lib/sw-sperre.mjs);
  //    so überlappen ihre Laufzeiten und die Schreibfenster sind schnell vorbei.
  //  - Parallel-Strang: alle übrigen Skripte mit begrenzter Nebenläufigkeit,
  //    lange Stufen zuerst.
  const swListe = offen.filter((p) => p.gruppe === "sw");
  const parallelListe = offen
    .filter((p) => p.gruppe !== "sw")
    .sort((a, b) => startGewicht(b.eintrag) - startGewicht(a.eintrag) || a.index - b.index);
  startreihenfolge = parallelListe.map((p) => {
    const wert = gemesseneZeiten.get(p.eintrag.name);
    return {
      name: p.eintrag.name,
      gemessenMs: wert?.mittelMs ?? 0,
      lastNormiertMs: startGewicht(p.eintrag),
      last: wert?.last ?? null,
    };
  });

  // W11: SW-Skripte laufen parallel; jeder Prüflauf hat eine eigene Kopie von
  // public/sw.js im temporären Serverwurzelverzeichnis (startTvCheck swKopie).
  const swStrang = Promise.all(
    swListe.map(async (p) => {
      if (sofortAbbruch) return;
      const res = await laufeSkript(p.eintrag, kindEnv(p));
      berichteErgebnis(p.eintrag, p.index, "sw", res);
    }),
  );

  const parallelStrang = (async () => {
    let naechster = 0;
    const arbeiter = Array.from({ length: Math.min(nebenlaeufigkeit, parallelListe.length || 1) }, async () => {
      for (;;) {
        const i = naechster;
        naechster += 1;
        if (i >= parallelListe.length || sofortAbbruch) return;
        const p = parallelListe[i];
        const res = await laufeSkript(p.eintrag, kindEnv(p));
        berichteErgebnis(p.eintrag, p.index, "parallel", res);
      }
    });
    await Promise.all(arbeiter);
  })();

  await Promise.all([swStrang, parallelStrang]);
  if (sharedBrowser) await sharedBrowser.close().catch(() => undefined);
  if (shared) await shared.cleanup();
}

try {
  await main();
} catch (error) {
  console.error(String(error?.stack ?? error));
  process.exitCode = 1;
}

// W33 P5: Kurze Bildcache-Rotprobe als fester Teil des Standard-Wellenlaufs.
// Sie nutzt einen eigenen kurzen Pruefserver, eigenen Temp-Bildcache und
// schreibt ihr Ergebnis dauerhaft nach screenshots/wellen/bildcache-rotprobe.json.
let bildcacheRotprobe = null;
let bildcacheProtokoll = null;
if (process.env.HAUSBOARD_BILDCACHE_ROTPROBE !== "0") {
  try {
    bildcacheRotprobe = fuehreBildcacheRotprobeAus({ root: ROOT, env });
  } catch (error) {
    bildcacheRotprobe = { ok: false, dauerS: null, fehler: String(error?.message ?? error).slice(0, 180) };
  }
  try {
    const eintrag = bildcacheProtokollEintrag(bildcacheRotprobe);
    bildcacheProtokoll = schreibeBildcacheProtokoll(path.join(REPORT_DIR, "bildcache-rotprobe.json"), eintrag);
  } catch (error) {
    bildcacheProtokoll = { fehler: String(error?.message ?? error).slice(0, 180) };
  }
}
const navigationsRetries = ergebnisse.flatMap((e) => (Array.isArray(e?.navigationsRetries) ? e.navigationsRetries : []));
const navigationsRetryZeile = navigationsRetryText(navigationsRetries);
const bildcacheTrend = bildcacheTrendStatus(bildcacheProtokoll?.auswertung);
const bildcacheArchivWarnungen = Array.isArray(bildcacheProtokoll?.jahresArchiv?.warnungen)
  ? bildcacheProtokoll.jahresArchiv.warnungen
  : [];
// W40 P4: W9P2-TTL-Archiv zusammenfassen und ueber Laeufe trenden.
let w9p2FortschrittArchiv = fortschrittArchivZusammenfassung(path.join(REPORT_DIR, "archiv"));
try {
  const archivVerlaufDatei = path.join(REPORT_DIR, "w9-p2-fortschritt-archiv-verlauf.json");
  const rv = schreibeFortschrittArchivVerlauf(archivVerlaufDatei, w9p2FortschrittArchiv);
  w9p2FortschrittArchiv = {
    ...rv.verlauf.aktuell,
    trend: rv.verlauf.trend,
    warnungen: rv.verlauf.warnungen,
    warnung: rv.verlauf.warnung,
    loeschfristTage: rv.verlauf.loeschfristTage,
    geloescht: rv.bereinigung?.entfernt ?? [],
    laeufe: rv.verlauf.laeufe.length,
    verlaufDatei: archivVerlaufDatei,
  };
} catch (error) {
  w9p2FortschrittArchiv = { ...w9p2FortschrittArchiv, verlaufFehler: String(error?.message ?? error).slice(0, 180) };
}
// W33 P3: Heartbeat-Messung aus W32 P3 als fester Bestandteil des Berichts.
let lockHeartbeat = null;
try {
  const messung = await messeLockHeartbeat({ root: ROOT });
  lockHeartbeat = {
    ...lockHeartbeatKurz(messung),
    heartbeat: messung.heartbeat,
    buildHeartbeat: messung.buildHeartbeat ?? null,
    buildHeartbeatLast: messung.buildHeartbeatLast ?? null,
    freigabe: messung.freigabe,
    aufraeumen: messung.aufraeumen,
    ownerBeobachtet: messung.build?.ownerBeobachtet ?? null,
    locksNachBuild: messung.build?.locksNachBuild ?? null,
    templatesNachBuild: messung.build?.templatesNachBuild ?? null,
    abgelaufenerLock: messung.abgelaufenerLock ?? null,
  };
  try {
    const verlaufDatei = path.join(REPORT_DIR, "lock-heartbeat-verlauf.json");
    const verlauf = schreibeLockHeartbeatVerlauf(verlaufDatei, lockHeartbeatVerlaufEintrag(lockHeartbeat));
    lockHeartbeat = {
      ...lockHeartbeat,
      verlaufDatei,
      verlauf: verlauf.verlauf,
      deltaTrend: verlauf.trend,
      buildTrend: verlauf.buildTrend,
      warnTrend: verlauf.warnTrend,
    };
  } catch (error) {
    lockHeartbeat = { ...lockHeartbeat, verlaufFehler: String(error?.message ?? error).slice(0, 180) };
  }
} catch (error) {
  lockHeartbeat = { ok: false, fehler: String(error?.message ?? error).slice(0, 180) };
}
const gesamtMs = Date.now() - startGesamt;
clearInterval(lastProbeTimer);
nimmLastProbe();
const lastProbe = { intervallMs: PROBE_MS, punkte: lastProben, zusammenfassung: lastProbeZusammenfassung(lastProben) };
const dbTemplate = { ...pgTemplateStatistik(), vorwaermen: dbTemplateVor };

// W25 P2: 12-Burner-Lauf bei anhaltender Fremdlastspitze verwerfen.
const verwerfen = bewerteVerwerfen(lastProben);
verwerfen.fruehAbgebrochen = sofortAbbruch;
verwerfen.fruehAbbruchMs = sofortAbbruch ? Math.round(sofortAbbruchMs) : null;
const kosten = leseKosten(KOSTEN_LOG);
// W22 P5: Bildcache-Trefferfehler sind ein roter Pruefpunkt.
// W24 P4: Der kurze Vorlauf prueft den Trefferfehler-Pfad in jedem Standardlauf.
const selbstprobe = bildcacheSelbstprobe();
const bildcache = { ...bildcacheStatus(kosten), selbstprobe };
// W40 P2: Optionaler Hydrations-Schwerlastlauf (Stufe 32) mit Verlauf und Trend.
let hydrationSchwerlast = null;
if (args.schwerlast) {
  const verlaufDatei = path.join(REPORT_DIR, "hydration-schwerlast-verlauf.json");
  const belegDatei = path.join(ROOT, "screenshots", "w10", "w10-p1-ergebnis.json");
  try {
    const lauf = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, "w8-p1-check.mjs")], {
      cwd: ROOT,
      env: { ...checkEnv(), W8_P1_SCHWERLAST: "1" },
      encoding: "utf8",
      timeout: SKRIPT_TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024,
    });
    let daten = null;
    try {
      daten = JSON.parse(fs.readFileSync(belegDatei, "utf8"));
    } catch {
      daten = null;
    }
    const eintrag = hydrationSchwerlastEintrag(daten);
    const rv = schreibeHydrationSchwerlastVerlauf(verlaufDatei, eintrag);
    hydrationSchwerlast = {
      ok: Boolean(lauf.status === 0 && eintrag.ok),
      exitCode: lauf.status,
      dauerS: eintrag.dauerS,
      budgetS: eintrag.budgetS,
      stufe: eintrag.stufe,
      routen: eintrag.routen,
      faelleGesamt: eintrag.faelleGesamt,
      faelleOk: eintrag.faelleOk,
      fehlerquote: eintrag.fehlerquote,
      retries: eintrag.retries,
      heapSpitzeBytes: eintrag.heapSpitzeBytes,
      rssSpitzeBytes: eintrag.rssSpitzeBytes,
      lastWaehrend: eintrag.lastWaehrend,
      lastNachher: eintrag.lastNachher,
      beleg: "screenshots/w10/w10-p1-ergebnis.json",
      verlaufDatei,
      aktuell: rv.verlauf.aktuell,
      trend: rv.verlauf.trend,
      warnungen: rv.verlauf.warnungen,
      warnung: rv.verlauf.warnung,
      ...(lauf.status !== 0
        ? { grund: `Hydration-Schwerlast rot (Exit ${lauf.status ?? "?"})`, tail: String(`${lauf.stdout ?? ""}${lauf.stderr ?? ""}`).trim().split("\n").slice(-8).join("\n") }
        : {}),
    };
  } catch (error) {
    hydrationSchwerlast = {
      ok: false,
      exitCode: null,
      fehler: String(error?.message ?? error).slice(0, 180),
      verlaufDatei,
    };
  }
}
// W27 P2: Bei fruehem Abbruch koennen Skripte ungestartet bleiben.
for (const p of plan) {
  if (!ergebnisse[p.index]) {
    ergebnisse[p.index] = {
      name: p.eintrag.name,
      datei: p.eintrag.file ?? `${p.eintrag.name}-check.mjs`,
      wave: p.eintrag.wave,
      nummer: p.eintrag.nummer,
      ok: false,
      exitCode: null,
      ms: 0,
      s: 0,
      gruppe: "abgebrochen",
      tail: "Frueh abgebrochen: Verwerfen",
      grund: "Frueh abgebrochen: Verwerfen",
    };
  }
}
const rot = [
  ...ergebnisse.filter((e) => !e.ok),
  ...(bildcache.rot ? [{ name: "Bildcache", ok: false, grund: bildcache.meldung, tail: "", code: 1, timedOut: false }] : []),
  ...(!selbstprobe.ok
    ? [{ name: "Bildcache-Vorlauf", ok: false, grund: "Trefferfehler-Selbstprobe hat nicht ausgeloest.", tail: "", code: 1, timedOut: false }]
    : []),
  ...(bildcacheRotprobe && !bildcacheRotprobe.ok
    ? [{ name: "Bildcache-Rotprobe", ok: false, grund: `Rotprobe rot: ${(bildcacheRotprobe.gruende ?? []).join("; ") || bildcacheRotprobe.fehler || "unbekannt"}`, tail: "", code: 1, timedOut: false }]
    : []),
  ...(queueE2e && !queueE2e.ok
    ? [{ name: "warteschlange-e2e", ok: false, grund: `Queue-E2E rot (Exit ${queueE2e.status})`, tail: queueE2e.tail || "", code: 1, timedOut: false }]
    : []),
  ...(hydrationSchwerlast && !hydrationSchwerlast.ok
    ? [{ name: "Hydration-Schwerlast", ok: false, grund: hydrationSchwerlast.grund ?? hydrationSchwerlast.fehler ?? "Hydration-Schwerlast rot", tail: hydrationSchwerlast.tail ?? "", code: 1, timedOut: false }]
    : []),
];

// Ausgabe in stabiler Reihenfolge: Welle, dann Punkt.
for (const e of ergebnisse) {
  const name = e.name.padEnd(8);
  console.log(`${e.ok ? "OK  " : "ROT "} ${name} ${dauer(e.ms).padStart(9)}${e.ok ? "" : `  ${e.grund}`}`);
  if (!e.ok) {
    console.log("  ┌─ letzte Zeilen ─────────────────────────────────────────");
    for (const line of (e.tail || "(keine Ausgabe)").split("\n")) console.log(`  │ ${line}`);
    console.log("  └─────────────────────────────────────────────────────────");
    const datei = e.datei ?? `${e.name}-check.mjs`;
    console.log(`  Einzeln: node scripts/${datei}`);
    console.log("");
  }
}

console.log("");
console.log("Übersicht");
console.log("Welle   gesamt   grün   rot   Zeit (Summe der Stufen)");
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
console.log(`Modus: ${modusText}`);
kosten.browserStartMs = geteilterBrowserStartMs;
kosten.jeSkript.sort((a, b) => b.screenshotS - a.screenshotS || b.kontextS - a.kontextS);
console.log(
  `Kosten: Browser ${(kosten.browserMs / 1000).toFixed(1)} s in ${kosten.browserAufrufe} Aufrufen (${kosten.modus || "—"}), Kontexte ${(kosten.kontextMs / 1000).toFixed(1)} s / ${kosten.kontexte}, Screenshots ${(kosten.screenshotMs / 1000).toFixed(1)} s / ${kosten.screenshots}`,
);
if (kosten.kopien > 0 || kosten.trefferfehler > 0) {
  const teile = Object.entries(kosten.kopienJeSkript).map(([name, w]) => `${name}: ${w.kopien} Kopien, ${w.trefferfehler} Trefferfehler`);
  console.log(`Bildcache: ${kosten.kopien} Kopien, ${kosten.trefferfehler} Trefferfehler (${teile.join("; ")})`);
}
if (kosten.trefferfehler > 0) console.error(`Bildcache-Trefferfehler: ${kosten.trefferfehler} – Kopie zeigte einen anderen Blickpunkt.`);
const topKosten = kosten.jeSkript.filter((k) => k.screenshots > 0 || k.kontexte > 0).slice(0, 5);
if (topKosten.length > 0) {
  console.log(
    `Kosten je Skript (Top 5): ${topKosten
      .map((k) => `${k.script} ${k.screenshotS.toFixed(1)} s / ${k.screenshots} Shots, ${k.kontextS.toFixed(1)} s / ${k.kontexte} Kontexte`)
      .join("; ")}`,
  );
}

console.log(
  `DB-Template: ${dbTemplate.bauten} Bauten, ${dbTemplate.treffer} Treffer, Trefferquote ${dbTemplate.trefferquote ?? "-"}, Aufraeumen ${dbTemplate.aufraeumenMs} ms, entfernt ${dbTemplate.entfernt}, Lock-Grenze ${dbTemplate.lockMaxMs} ms, Cache ${dbTemplate.cacheDir}.`,
);
if (lockHeartbeat) {
  const hb = lockHeartbeat.heartbeat ?? {};
  const bh = lockHeartbeat.buildHeartbeat ?? {};
  const buildDeltas = (bh.builds ?? []).map((b) => `${b.deltaMs} ms / ${b.buildDauerS} s / ${b.heartbeatAnzahl} HB`).join(", ");
  console.log(
    `Lock-Heartbeat: ${lockHeartbeat.ok ? "grün" : "rot"}, Szenario-Delta ${lockHeartbeat.deltaMs ?? "?"} ms (${hb.vorher ?? "?"} -> ${hb.nachher ?? "?"}), Trend ${lockHeartbeat.deltaTrend?.trend ?? "?"} (${lockHeartbeat.deltaTrend?.aenderungMs ?? "?"} ms), Verlauf ${lockHeartbeat.verlauf?.length ?? 0} Laeufe, abgelaufener Lock=${lockHeartbeat.abgelaufenerLockOk}, Build ${lockHeartbeat.buildDauerS ?? "?"} s, Owner-PID ${lockHeartbeat.ownerPid ?? "?"} (Kind=${lockHeartbeat.ownerPidIstKind}), eigen=${lockHeartbeat.eigenOk}, fremd=${lockHeartbeat.fremdOk}, fremd unveraendert=${lockHeartbeat.fremdUnveraendert}, frisch stale=${lockHeartbeat.frischStale}, alt stale=${lockHeartbeat.altStale}.`,
  );
  console.log(
    `Lock-Heartbeat echte Builds: ${bh.ok ? "grün" : "rot"}, ${bh.anzahl ?? 0} Builds, Delta Mittel ${bh.mittelDeltaMs ?? "?"} ms (${buildDeltas || "-"}), Build-Trend ${lockHeartbeat.buildTrend?.trend ?? "?"} (${lockHeartbeat.buildTrend?.aenderungMs ?? "?"} ms), Verlauf Build-Deltas ${(lockHeartbeat.verlauf ?? []).map((e) => e.buildDeltaMs ?? "-").join(", ")}.`,
  );
  const bhl = lockHeartbeat.buildHeartbeatLast ?? null;
  if (bhl?.stufen) {
    const stufenText = bhl.stufen
      .map((s) => `${s.eigeneBurner} Burner: ${s.ok ? "ok" : "rot"}, Min ${s.minDeltaMs ?? "?"} / Mittel ${s.mittelDeltaMs ?? "?"} / Max ${s.maxDeltaMs ?? "?"} ms, Spanne ${s.spanneMs ?? "?"} ms, Abweichung ${s.abweichung?.mittelMs ?? "?"} ms (${s.abweichung?.prozent ?? "?"} %), Last ${s.last?.vorher ?? "?"} -> ${s.last?.waehrend ?? "?"} -> ${s.last?.nachher ?? "?"} (eigene ${s.last?.eigeneVorher ?? "?"} -> ${s.last?.eigeneWaehrend ?? "?"} -> ${s.last?.eigeneNachher ?? "?"})`)
      .join("; ");
    console.log(
      `Build-Heartbeat Laststufen: ${bhl.ok ? "grün" : "rot"}, Toleranzfenster ${bhl.toleranzfenster?.untenMs ?? "?"}-${bhl.toleranzfenster?.obenMs ?? "?"} ms (Mittel ${bhl.toleranzfenster?.mittelMs ?? "?"} ms, Spanne ${bhl.toleranzfenster?.spanneMs ?? "?"} ms), Warnungen ${bhl.warnungAnzahl ?? 0}${(bhl.warnungen ?? []).length > 0 ? ` (${bhl.warnungen.join(" | ")})` : ""}; Warntrend ${lockHeartbeat.warnTrend?.warnungTrend?.trend ?? "?"} (${lockHeartbeat.warnTrend?.warnungTrend?.aenderungMs ?? "?"}, Summe ${lockHeartbeat.warnTrend?.warnungSumme ?? 0}, Ausreisser-Stufen ${(lockHeartbeat.warnTrend?.letzteAusreisserStufen ?? []).join("/") || "-"}); ${stufenText}.`,
    );
  }
}
if (bildcacheRotprobe) {
  const rp = bildcacheRotprobe;
  const punkte = (rp.faelle ?? [])
    .map((f) => `${f.fall}: ${f.shots} Aufnahmen, ${f.kopien} Kopien, ${f.trefferfehler} Trefferfehler, Trefferquote ${f.trefferquote ?? 0}`)
    .join("; ");
  console.log(
    `Bildcache-Rotprobe: ${rp.ok ? "grün" : "rot"}, ${rp.dauerS ?? "?"} s, unter20s=${rp.unter20s}, Gesamt ${rp.metrik?.screenshots ?? 0} Aufnahmen / ${rp.metrik?.kopien ?? 0} Kopien / ${rp.metrik?.trefferfehler ?? 0} Trefferfehler, Trefferquote ${rp.urteil?.trefferquote ?? 0}, eigene Burner ${rp.last?.eigeneVorher ?? "?"} -> ${rp.last?.eigeneNachher ?? "?"}, Last ${rp.last?.start ?? "?"} -> ${rp.last?.ende ?? "?"}; ${punkte || "keine Bildpunkte"}; Protokoll ${bildcacheProtokoll?.laeufe ?? "?"} gueltige Laeufe, ohne Kopien getrennt: Altbestand ${bildcacheProtokoll?.auswertung?.altOhneKopien?.altbestand ?? 0}, Fehlversuche ${bildcacheProtokoll?.auswertung?.altOhneKopien?.fehlversuche ?? 0} (gesamt ${bildcacheProtokoll?.auswertung?.altOhneKopien?.anzahl ?? 0}); letzte 5: ${bildcacheProtokoll?.auswertung?.letzte5?.anzahl ?? 0} Laeufe, ok ${bildcacheProtokoll?.auswertung?.letzte5?.davonOk ?? "?"}, Quote letzte ${bildcacheProtokoll?.auswertung?.letzte5?.letzteTrefferquote ?? "?"}, Mittel ${bildcacheProtokoll?.auswertung?.letzte5?.mittlereTrefferquote ?? "?"}, Kopien ${bildcacheProtokoll?.auswertung?.letzte5?.kopienSumme ?? "?"}; alle: ${bildcacheProtokoll?.auswertung?.alle?.anzahl ?? 0} Laeufe, ok ${bildcacheProtokoll?.auswertung?.alle?.davonOk ?? "?"}, Mittel ${bildcacheProtokoll?.auswertung?.alle?.mittlereTrefferquote ?? "?"}, Kopien ${bildcacheProtokoll?.auswertung?.alle?.kopienSumme ?? "?"}; je Bildpunkt: ${Object.entries(bildcacheProtokoll?.auswertung?.jeBildpunkt ?? {}).map(([id, p]) => `${id} Quote ${p?.trefferquote ?? "?"} (${p?.kopienSumme ?? 0}/${p?.shotsSumme ?? 0} Kopien/Aufnahmen, ${p?.anzahl ?? 0} Laeufe, Trend ${p?.trend?.richtung ?? "?"} ${p?.trend?.aenderungProzent ?? "?"} %${p?.trend?.warnung ? `, Warnung: ${p.trend.warnung}` : ""})`).join("; ") || "-"}; Trendwarnungen ${bildcacheProtokoll?.auswertung?.trendWarnungAnzahl ?? 0}; Trendstatus ${bildcacheTrend?.status ?? "?"}; Jahresarchiv ${bildcacheProtokoll?.jahresArchiv?.anzahl ?? 0} Eintraege in ${(bildcacheProtokoll?.jahresArchiv?.dateien ?? []).length} Dateien; Rotationsindex ${(bildcacheProtokoll?.jahresArchiv?.rotationsIndex ?? []).map((x) => `${x.jahr}:${x.anzahl}@${x.letzteAuslagerung ?? "-"}`).join(", ") || "-"}; Archivwarnungen ${bildcacheArchivWarnungen.length > 0 ? bildcacheArchivWarnungen.join(" | ") : "keine"}.`,
  );
}
if (hydrationSchwerlast) {
  const hs = hydrationSchwerlast;
  console.log(
    `Hydration-Schwerlast (optional): ${hs.ok ? "grün" : "rot"}, Stufe ${hs.stufe ?? "?"}, ${hs.faelleOk ?? "?"}/${hs.faelleGesamt ?? "?"} Faelle, Fehlerquote ${hs.fehlerquote ?? "?"}, Retries ${hs.retries ?? "?"}, Dauer ${hs.dauerS ?? "?"} s, Last waehrend ${hs.lastWaehrend ?? "?"} / nachher ${hs.lastNachher ?? "?"}, Heap-Spitze ${hs.heapSpitzeBytes ?? "?"} B, RSS-Spitze ${hs.rssSpitzeBytes ?? "?"} B, Trend Dauer ${hs.trend?.dauer?.richtung ?? "?"} (${hs.trend?.dauer?.aenderungS ?? "?"} s), Verlauf ${hs.aktuell ? "1+" : "0"} Laeufe${hs.warnungen?.length ? `, Warnung: ${hs.warnungen.join(" | ")}` : ""}.`,
  );
}
console.log(
  `W9P2-Fortschritt-Archiv: ${w9p2FortschrittArchiv?.anzahl ?? 0} Dateien, ${w9p2FortschrittArchiv?.groesseBytes ?? 0} Bytes, aelteste ${w9p2FortschrittArchiv?.aeltesteDatei ?? "-"} (${w9p2FortschrittArchiv?.aeltesteZeit ?? "-"}), Trend Anzahl ${w9p2FortschrittArchiv?.trend?.anzahl?.richtung ?? "?"} (${w9p2FortschrittArchiv?.trend?.anzahl?.aenderung ?? "?"}), Groesse ${w9p2FortschrittArchiv?.trend?.groesseBytes?.richtung ?? "?"} (${w9p2FortschrittArchiv?.trend?.groesseBytes?.aenderung ?? "?"} Bytes), Loeschfrist ${w9p2FortschrittArchiv?.loeschfristTage ?? "?"} Tage, geloescht ${(w9p2FortschrittArchiv?.geloescht ?? []).length}${w9p2FortschrittArchiv?.warnung ? `, Warnung: ${w9p2FortschrittArchiv.warnung}` : ""}.`,
);
console.log(`Navigations-Retries: ${navigationsRetryZeile}.`);
console.log(
  `Lastprotokoll: ${lastProbe.zusammenfassung.punkte} Punkte alle ${(PROBE_MS / 1000).toFixed(1)} s, eigen max ${lastProbe.zusammenfassung.eigenMax}, fremd max ${lastProbe.zusammenfassung.fremdMax}, fremd Mittel ${lastProbe.zusammenfassung.fremdMittel}, Momentan-Fremd max ${lastProbe.zusammenfassung.momentanFremdMax}, Mittel ${lastProbe.zusammenfassung.momentanFremdMittel}.`,
);
if (verwerfen.aktiv) {
  console.log(
    verwerfen.verworfen
      ? `Lauf verworfen: ${verwerfen.grund}.${sofortAbbruch ? ` Frueh abgebrochen nach ${(sofortAbbruchMs / 1000).toFixed(1)} s.` : ""}`
      : `Lauf nicht verworfen: ${verwerfen.grund}.`,
  );
}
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

const lastNachher = leseLast();
const eigeneNachher = zaehleEigeneBurner();
const runnableNachher = leseMomentanLast();
const momentanNachher = messeCpuLast();
try {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(
    REPORT_FILE,
    JSON.stringify(
      {
        erstellt: new Date().toISOString(),
        filter: { nur: args.nur, ab: args.ab },
        modus: sequenziell ? "sequenziell" : "parallel",
        nebenlaeufigkeit,
        uhr: args.uhr,
        uhrIso: args.uhr ? berlinUhrIso(args.uhr) : null,
        startreihenfolge,
        last: lastBericht(lastVorher, lastNachher, eigeneVorher, eigeneNachher, momentanVorher, momentanNachher, runnableVorher, runnableNachher),
        lastProbe,
        dbTemplate,
        verwerfen,
        queueE2e,
        kosten,
        bildcache,
        bildcacheRotprobe,
        bildcacheProtokoll,
        bildcacheTrend,
        bildcacheArchivWarnungen,
        navigationsRetries,
        navigationsRetryZeile,
        w9p2FortschrittArchiv,
        hydrationTeilbericht: hydrationTeilberichtAusErgebnis(path.join(REPORT_DIR, "..", "w10", "w10-p1-ergebnis.json")),
        hydrationSchwerlast,
        lockHeartbeat,
        abschluss: leseLetztenAbschluss(path.join(REPORT_DIR, "burner-laeufe.json")),
        gruppen: {
          sw: plan.filter((p) => p.gruppe === "sw").map((p) => p.eintrag.name),
          parallel: plan.filter((p) => p.gruppe === "parallel").map((p) => p.eintrag.name),
        },
        gesamtMs,
        gesamtS: Number((gesamtMs / 1000).toFixed(2)),
        gesamt: ergebnisse.length,
        gruen: ergebnisse.length - ergebnisse.filter((e) => !e.ok).length,
        rot: rot.length,
        ergebnisse,
      },
      null,
      2,
    ),
  );
  schreibeStartzeiten(ergebnisse, lastVorher, lastNachher, eigeneVorher, eigeneNachher, momentanVorher, momentanNachher);
  console.log(`Bericht: screenshots/wellen/uebersicht.json`);
} catch {
  console.log("Hinweis: Bericht konnte nicht geschrieben werden.");
}

process.exit(verwerfen.verworfen ? 2 : rot.length > 0 ? 1 : 0);
