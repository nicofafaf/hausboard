#!/usr/bin/env node
/**
 * W37 P5: Wrapper-Erfolgslauf mit Archivrotation (11 -> 10) end-to-end pruefen.
 * Legt Kopien eines echten Archivs als alte Seed-Dateien an, bis 11 Dateien im
 * Archiv liegen, startet den echten Wrapper (1 eigener Burner, 1 Versuch) und
 * prueft danach: 10 Dateien, Laufdauer direkt aus dem Wrapper in Meldung und
 * Archiv, relativer Archivpfad. Eigene Seed-Dateien werden danach entfernt.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const REPORT_DIR = path.join(ROOT, "screenshots", "wellen");
const ARCHIV_DIR = path.join(REPORT_DIR, "archiv");
const UEBERSICHT = path.join(REPORT_DIR, "uebersicht.json");
const ERGEBNIS = path.join(REPORT_DIR, "w37-p5-wrapper-rotation.json");
const MAX = 10;
const ZIEL = 11;

function archivDateien() {
  if (!fs.existsSync(ARCHIV_DIR)) return [];
  return fs
    .readdirSync(ARCHIV_DIR)
    .filter((n) => /^burner-laeufe-.*\.json$/.test(n))
    .map((n) => {
      const voll = path.join(ARCHIV_DIR, n);
      return { name: n, voll, mtimeMs: fs.statSync(voll).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
}

const seedNamen = [];
const ergebnis = { ok: false, fehler: [], seed: 0, vorher: 0, nachher: null, entfernt: [] };
try {
  const vorhanden = archivDateien();
  ergebnis.vorher = vorhanden.length;
  if (vorhanden.length > ZIEL) {
    throw new Error(`Archiv hat bereits ${vorhanden.length} Dateien (> ${ZIEL}); nichts veraendert.`);
  }
  const quelle = vorhanden.find((d) => fs.existsSync(d.voll));
  if (!quelle) throw new Error("Keine echte Archivdatei als Kopiervorlage gefunden.");
  const inhalt = fs.readFileSync(quelle.voll, "utf8");
  fs.mkdirSync(ARCHIV_DIR, { recursive: true });
  let nr = 0;
  while (archivDateien().length < ZIEL) {
    nr += 1;
    const tag = String(nr).padStart(2, "0");
    const name = `burner-laeufe-2026-12-${tag}T00-00-00-000Z.json`;
    const voll = path.join(ARCHIV_DIR, name);
    if (fs.existsSync(voll)) continue;
    fs.writeFileSync(voll, inhalt);
    const zeit = new Date(Date.UTC(2026, 11, nr, 0, 0, 0));
    fs.utimesSync(voll, zeit, zeit);
    seedNamen.push(name);
  }
  ergebnis.seed = seedNamen.length;
  console.log(`W37 P5: Archiv auf ${archivDateien().length} Dateien vorbereitet (${seedNamen.length} Seed-Kopien).`);

  const lauf = spawnSync(
    process.execPath,
    [
      path.join(ROOT, "scripts", "burner-12-lauf.mjs"),
      "--burner",
      "1",
      "--versuche",
      "1",
      "--gueltige",
      "1",
      "--starttrotz",
      "--max-warte",
      "0",
      "--timeout",
      "900",
    ],
    { cwd: ROOT, encoding: "utf8", timeout: 900000, maxBuffer: 16 * 1024 * 1024 },
  );
  if (lauf.stdout) console.log(String(lauf.stdout).trim());
  if (lauf.stderr) console.error(String(lauf.stderr).trim());
  ergebnis.exit = lauf.status;
  if (lauf.error) ergebnis.fehler.push(`Wrapper-Fehler: ${String(lauf.error.message ?? lauf.error)}`);
  if (lauf.status !== 0) ergebnis.fehler.push(`Wrapper-Exit ${lauf.status}`);

  const nachher = archivDateien();
  ergebnis.nachher = nachher.length;
  if (nachher.length !== MAX) ergebnis.fehler.push(`Archiv hat ${nachher.length} statt ${MAX} Dateien`);
  const uebersicht = JSON.parse(fs.readFileSync(UEBERSICHT, "utf8"));
  const abschluss = uebersicht.abschluss ?? {};
  ergebnis.abschluss = {
    abgeschlossen: abschluss.abgeschlossen === true,
    meldung: abschluss.meldung ?? null,
    laufDauerS: abschluss.laufDauerS ?? null,
    archivPfad: abschluss.archivPfad ?? null,
  };
  if (abschluss.abgeschlossen !== true) ergebnis.fehler.push("uebersicht.abschluss.abgeschlossen ist nicht true");
  const neueste = nachher.find((d) => d.voll === path.resolve(ROOT, String(abschluss.archivPfad ?? "")));
  if (!neueste) ergebnis.fehler.push("Archivdatei aus uebersicht.abschluss.archivPfad nicht gefunden");
  if (neueste) {
    const archiv = JSON.parse(fs.readFileSync(neueste.voll, "utf8"));
    const gewaehlt = Array.isArray(archiv.laeufe) ? archiv.laeufe.find((l) => l.lauf === archiv.gewaehlt) : null;
    const dauerS = Number(archiv.laufDauerS);
    ergebnis.archiv = {
      datei: path.relative(ROOT, neueste.voll).split(path.sep).join("/"),
      laufDauerS: archiv.laufDauerS,
      gewaehltLauf: archiv.gewaehlt ?? null,
      gewaehltDauerS: gewaehlt?.dauerS ?? null,
      meldung: archiv.abschlussMeldung ?? null,
      entfernt: Array.isArray(archiv.entfernt) ? archiv.entfernt.length : null,
    };
    if (!Number.isFinite(dauerS) || dauerS <= 0) ergebnis.fehler.push("Archiv-Laufdauer fehlt oder ist ungueltig");
    if (Number(abschluss.laufDauerS) !== dauerS) ergebnis.fehler.push("uebersicht.abschluss.laufDauerS passt nicht zum Archiv");
    if (Number(gewaehlt?.dauerS) !== dauerS) ergebnis.fehler.push("Archiv-Laufdauer passt nicht zu laeufe[gewaehlt].dauerS");
    if (!String(abschluss.meldung ?? "").includes(`Laufdauer ${dauerS} s`)) ergebnis.fehler.push("Abschlussmeldung enthaelt die Wrapper-Laufdauer nicht");
    if (!String(abschluss.meldung ?? "").includes(`Archiv ${abschluss.archivPfad}`)) ergebnis.fehler.push("Abschlussmeldung enthaelt den relativen Archivpfad nicht");
    if (!String(archiv.abschlussMeldung ?? "").includes(`Laufdauer ${dauerS} s`)) ergebnis.fehler.push("Archivmeldung enthaelt die Wrapper-Laufdauer nicht");
    ergebnis.archiv.entfernt = Number.isFinite(Number(archiv.entfernt)) ? Number(archiv.entfernt) : null;
  }
  const nachherNamen = new Set(nachher.map((d) => d.name));
  const vorherNamen = [...vorhanden.map((d) => d.name), ...seedNamen];
  ergebnis.entfernt = [...new Set(vorherNamen)].filter((name) => !nachherNamen.has(name));
  if (ergebnis.archiv && ergebnis.archiv.entfernt === null) {
    ergebnis.archiv.entfernt = ergebnis.entfernt.length;
  }
  ergebnis.ok = ergebnis.fehler.length === 0;
} catch (error) {
  ergebnis.fehler.push(String(error?.message ?? error));
} finally {
  const rotationsEntfernt = new Set(Array.isArray(ergebnis.entfernt) ? ergebnis.entfernt : []);
  ergebnis.aufgeraeumt = seedNamen.filter((name) => !rotationsEntfernt.has(name) && fs.existsSync(path.join(ARCHIV_DIR, name))).length;
  for (const name of seedNamen) {
    try {
      fs.rmSync(path.join(ARCHIV_DIR, name), { force: true });
    } catch {
      // Einzelne Seed-Datei bleibt liegen; naechster Lauf raeumt weiter auf.
    }
  }
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(ERGEBNIS, JSON.stringify(ergebnis, null, 2));
}
console.log(
  `W37 P5: ${ergebnis.ok ? "OK" : "FAIL"}, Archiv ${ergebnis.vorher}+${ergebnis.seed} ${ergebnis.nachher === null ? "?" : "-> " + ergebnis.nachher} (max ${MAX}), durch Rotation entfernt ${ergebnis.entfernt.length}, Seeds aufgeraeumt ${ergebnis.aufgeraeumt ?? 0}, Laufdauer ${ergebnis.archiv?.laufDauerS ?? "?"} s, Meldung: ${ergebnis.abschluss?.meldung ?? "-"}.`,
);
if (ergebnis.fehler.length > 0) {
  for (const f of ergebnis.fehler) console.error(`W37 P5 Fehler: ${f}`);
  process.exit(1);
}
