#!/usr/bin/env node
/**
 * W25 P2/W25 P5: 12-Burner-Gesamtlauf mit Lastprotokoll und Abbruchkriterium.
 * Startet eigene Burner (HAUSBOARD_BURNER=1), wartet auf eine Startlast unter
 * der Grenze, laedt check-wellens und verwirft den Lauf bei anhaltender
 * Fremdlastspitze (Exit 2 / verwerfen.verworfen) und startet neu.
 *
 * W27 P4: --max-warte S (Standard 30 s statt 180 s), --starttrotz startet sofort.
 * Aufruf: node scripts/burner-12-lauf.mjs [--versuche 3] [--burner 12] [--startlast 1.2]
 *                                        [--max-warte 30] [--starttrotz]
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { BURNER_ZEITLIMIT_P90_FAKTOR, BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR, burnerDauerTrend, burnerZeitlimitAusDauern, burnerZeitlimitMs, leseLetzteLaufdauern } from "./lib/burner-limit.mjs";
import { navigationsRetryText } from "./lib/w9p2-offline.mjs";
import {
  burnerStartOptionen,
  startLastEcht,
  wrapperLaufUrteil,
  fremdStartanteil,
  eigenesAbklingen,
  schreibeLaufbericht,
  pruefeLaufberichtSchema,
  fortsetzungAusBericht,
  fortsetzungsStatus,
  archiviereLaufbericht,
  relativerArchivPfad,
  abschlussMeldungErweitert,
  findeLaufberichtFuerFortsetzung,
  aktualisiereUebersichtAbschluss,
  LAUFBERICHT_SCHEMA_VERSION,
} from "./lib/burner-start.mjs";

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
// W38 P5/W41 P1: ohne --timeout das Limit automatisch aus den letzten Laufdauern ableiten (P90-Kopplung und Median-Sicherheitsfaktor).
const letzteDauernChronologisch = leseLetzteLaufdauern(OUT_FILE, 10).reverse();
const autoZeitlimit = burnerZeitlimitAusDauern(letzteDauernChronologisch.slice(-5), {
  p90Faktor: BURNER_ZEITLIMIT_P90_FAKTOR,
  medianSicherheitsfaktor: BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR,
});
// W40 P1: Median und 90%-Perzentil der letzten zehn Laufdauern (chronologisch) trenden.
const dauerTrend = burnerDauerTrend(letzteDauernChronologisch);
const zeitlimitMs = timeoutS > 0 ? Math.round(timeoutS * 1000) : autoZeitlimit.ms;
const zeitlimitQuelle = timeoutS > 0 ? "argument" : autoZeitlimit.basis;
console.log(
  `Zeitlimit: ${zeitlimitMs} ms (${zeitlimitQuelle === "argument" ? `--timeout ${timeoutS} s` : `auto: ${autoZeitlimit.anzahl} Laufdauern, max ${autoZeitlimit.maxDauerS ?? "-"} s, P90 ${autoZeitlimit.p90S ?? "-"} s, Faktor ${autoZeitlimit.faktor}, P90-Faktor ${autoZeitlimit.p90Faktor}, Median-Trend ${autoZeitlimit.medianTrend}, Sicherheitsfaktor ${autoZeitlimit.sicherheitsFaktor}, Basis ${autoZeitlimit.basisObergrenzeS} s, Aufschlag ${autoZeitlimit.aufschlagS} s, Obergrenze ${autoZeitlimit.obergrenzeS} s`}).`,
);
console.log(
  `Zeitlimit-Trend: ${dauerTrend.anzahl} Laufdauern, Median ${dauerTrend.medianS ?? "-"} s, 90%-Perzentil ${dauerTrend.p90S ?? "-"} s, Trend ${dauerTrend.trend}${dauerTrend.medianAenderungS !== null ? ` (${dauerTrend.medianAenderungS > 0 ? "+" : ""}${dauerTrend.medianAenderungS} s)` : ""}.`,
);
if (dauerTrend.warnung) console.warn(`Warnung: ${dauerTrend.warnung}.`);
const maxWarteArg = process.argv.includes("--max-warte") ? Number(process.argv[process.argv.indexOf("--max-warte") + 1]) : NaN;
const startOptionen = burnerStartOptionen(
  Number.isFinite(maxWarteArg) && maxWarteArg >= 0 ? maxWarteArg : 30,
  process.argv.includes("--starttrotz"),
);
// W30 P1: --rot-probe erzwingt im ersten Versuch einen roten Bildcache-Punkt
// (HAUSBOARD_BILD_CACHE_FEHLER=1), damit der Wrapper Wiederholung und
// roteGruende end-to-end zeigt; die folgenden Versuche laufen normal.
const rotProbe = process.argv.includes("--rot-probe");
// W33 P1: Einen abgebrochenen Lauf aus dem gespeicherten Bericht fortsetzen.
// Der Bericht wird schema-geprueft; kaputte Einzeleintraege werden verworfen,
// die gueltigen Versuche bleiben erhalten. Der naechste Versuch beginnt nach
// dem letzten vollstaendigen Versuch.
const fortsetzen = process.argv.includes("--fortsetzen");
// W31 P1: Abklingen der eigenen Burner zwischen zwei Versuchen abwarten.
const abklingenArg = process.argv.includes("--abklingen") ? Number(process.argv[process.argv.indexOf("--abklingen") + 1]) : NaN;

function leseLast() {
  try {
    return Number(fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/)[0]) || 0;
  } catch {
    return 0;
  }
}

function leseRunnable() {
  try {
    const feld = fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/)[3] || "";
    return Number(feld.split("/")[0]) || 0;
  } catch {
    return 0;
  }
}

let vorhanden = null;
let fortsetzung = null;
let fortsetzungQuelle = null;
if (fortsetzen) {
  const quelle = findeLaufberichtFuerFortsetzung(OUT_FILE);
  if (!quelle) {
    console.warn(`Fortsetzen: ${OUT_FILE} und kein Archiv gefunden, starte neu.`);
  } else {
    try {
      const roh = quelle.bericht;
      const pruefung = pruefeLaufberichtSchema(roh);
      if (!pruefung.bericht) {
        console.error(`Fortsetzen nicht moeglich: ${pruefung.fehler.join("; ")}`);
        process.exit(1);
      }
      const plan = fortsetzungAusBericht(pruefung.bericht, { gueltigeZiel });
      const status = fortsetzungsStatus(plan);
      vorhanden = pruefung.bericht;
      fortsetzungQuelle = quelle;
      fortsetzung = {
        datei: quelle.datei,
        quelle: quelle.quelle,
        schemaOk: pruefung.ok,
        uebernommen: plan.laeufe.length,
        kaputteEintraege: pruefung.kaputteLaeufe.length,
        kaputteDetails: pruefung.kaputteLaeufe,
        letzterLauf: plan.letzterLauf,
        abLauf: plan.naechsterLauf,
        abgeschlossen: plan.abgeschlossen,
        startet: status.startet,
        meldung: status.meldung,
      };
      if (!pruefung.ok) {
        console.warn(
          `Warnung: ${pruefung.kaputteLaeufe.length} kaputte Eintraege in ${quelle.datei} verworfen; ${plan.laeufe.length} gueltige Versuche uebernommen.`,
        );
      }
      console.log(status.meldung);
    } catch (error) {
      console.error(`Fortsetzen nicht moeglich: ${String(error?.message ?? error)}`);
      process.exit(1);
    }
  }
}
const gesamt = {
  schemaVersion: LAUFBERICHT_SCHEMA_VERSION,
  erstellt: vorhanden?.erstellt ?? new Date().toISOString(),
  burner: burnerAnzahl,
  startlastGrenze,
  maxWarteS: startOptionen.maxWarteS,
  startTrotz: startOptionen.startTrotz,
  versuche: maxVersuche,
  gueltigeZiel,
  zeitlimitMs,
  zeitlimitQuelle,
  zeitlimitAuto: autoZeitlimit,
  zeitlimitTrend: dauerTrend,
  rotProbe,
  abgeschlossen: false,
  abschlussMeldung: null,
  abklingen: {
    standardS: eigenesAbklingen(burnerAnzahl).s,
    maxRestLast: eigenesAbklingen(burnerAnzahl).maxRestLast,
    ueberschriebenS: Number.isFinite(abklingenArg) && abklingenArg >= 0 ? abklingenArg : null,
    gesamtS: Number(vorhanden?.abklingen?.gesamtS) || 0,
  },
  laeufe: vorhanden ? [...vorhanden.laeufe] : [],
  gewaehlt: vorhanden?.gewaehlt ?? null,
  gueltige: vorhanden ? [...vorhanden.gueltige] : [],
  roteGueltige: vorhanden ? [...vorhanden.roteGueltige] : [],
  ...(fortsetzung ? { fortsetzung } : {}),
};
let gewaehlt =
  vorhanden?.gewaehlt != null ? (gesamt.laeufe.find((l) => l.lauf === vorhanden.gewaehlt) ?? null) : null;
let gueltige = gesamt.gueltige.length;
const startLauf = vorhanden && vorhanden.laeufe.length > 0 ? Math.max(...vorhanden.laeufe.map((l) => l.lauf)) + 1 : 1;
let ersterLaufImProzess = true;
// W32 P1: Nach jedem Versuch (und schon zu Beginn) den Zwischenstand sichern.
function sichereZwischenstand() {
  gesamt.gewaehlt = gewaehlt ? gewaehlt.lauf : null;
  gesamt.abgeschlossen = Boolean(gewaehlt && gueltige >= gueltigeZiel);
  gesamt.zuletztAktualisiert = new Date().toISOString();
  try {
    schreibeLaufbericht(OUT_FILE, gesamt);
  } catch {
    // Ein Schreibfehler darf den Lauf nicht stoppen.
  }
}
if (!fortsetzung?.abgeschlossen) sichereZwischenstand();
if (fortsetzung?.abgeschlossen) {
  const gewaehltEintrag = vorhanden?.gewaehlt != null ? (gesamt.laeufe.find((l) => l.lauf === vorhanden.gewaehlt) ?? null) : null;
  gesamt.laufDauerS = Number.isFinite(Number(gewaehltEintrag?.dauerS)) ? Number(gewaehltEintrag.dauerS) : null;
  gesamt.abgeschlossen = true;
  gesamt.abschlussMeldung = `Abschluss: Ziel erreicht (${gesamt.gueltige.length}/${gueltigeZiel} gueltige Laeufe, gewaehlt Lauf ${vorhanden?.gewaehlt ?? gesamt.gewaehlt ?? "-"}).`;
  gesamt.zuletztAktualisiert = new Date().toISOString();
  let archiv = null;
  try {
    if (fortsetzungQuelle?.quelle === "archiv") {
      const rel = relativerArchivPfad(fortsetzungQuelle.datei, ROOT);
      const meldung = abschlussMeldungErweitert(gesamt.abschlussMeldung, gesamt.laufDauerS, rel);
      archiv = {
        archiviert: true,
        datei: fortsetzungQuelle.datei,
        relativerPfad: rel,
        meldung,
        laufDauerS: gesamt.laufDauerS,
        aktivEntfernt: false,
        grund: "bereits-archiviert",
      };
    } else {
      archiv = archiviereLaufbericht(OUT_FILE, gesamt, { basisDir: ROOT, laufDauerS: gesamt.laufDauerS });
    }
  } catch (error) {
    console.warn(`Archivieren fehlgeschlagen: ${String(error?.message ?? error)}`);
    sichereZwischenstand();
  }
  gesamt.abschlussMeldung =
    archiv?.meldung ?? abschlussMeldungErweitert(gesamt.abschlussMeldung, gesamt.laufDauerS, archiv?.relativerPfad ?? null);
  try {
    aktualisiereUebersichtAbschluss(REPORT_FILE, gesamt, archiv);
  } catch {
    // Abschlussmeldung ist Zusatzinformation.
  }
  console.log(gesamt.abschlussMeldung);
  process.exit(0);
}
for (let lauf = startLauf; lauf <= maxVersuche && gueltige < gueltigeZiel; lauf += 1) {
  // W31 P1: Vor dem naechsten Versuch warten, bis die eigenen Burner des
  // Vorlaufs aus der 1-min-Last abgeklungen sind. Sonst wuerde check-wellens
  // das Abklingen als Fremdlast sehen und den Folgeversuch faelschlich verwerfen.
  // W33 P1: Beim ersten Versuch nach einer Fortsetzung gibt es keine eigenen
  // Burner aus einem Vorlauf in diesem Prozess; dann nicht warten.
  const mussAbklingen = !ersterLaufImProzess;
  ersterLaufImProzess = false;
  let abklingenS = 0;
  let abklingenLast = null;
  if (mussAbklingen) {
    const standard = eigenesAbklingen(burnerAnzahl);
    abklingenS = Number.isFinite(abklingenArg) && abklingenArg >= 0 ? abklingenArg : standard.s;
    if (abklingenS > 0) {
      console.log(`Warte ${abklingenS} s auf Abklingen der eigenen Burner aus Lauf ${lauf - 1} …`);
      await sleep(abklingenS * 1000);
    }
    abklingenLast = leseLast();
    gesamt.abklingen.gesamtS += abklingenS;
  }
  // W29 P5: Eigene Burner laufen schon, damit die Startlast um ihren Anteil
  // bereinigt werden kann (Fremdanteil statt Gesamtlast).
  const pids = [];
  for (let i = 0; i < burnerAnzahl; i += 1) {
    const p = spawn("yes", [], { cwd: ROOT, env: { ...process.env, HAUSBOARD_BURNER: "1" }, stdio: "ignore" });
    pids.push(p);
  }
  await sleep(1000);
  const leseFremd = () => fremdStartanteil(leseLast(), leseRunnable(), burnerAnzahl);
  const warteStart = Date.now();
  let fremdJetzt = leseFremd();
  let startPruefung = startLastEcht(fremdJetzt.last, fremdJetzt.runnable, { startlast: startlastGrenze });
  while (
    !startOptionen.startTrotz &&
    startPruefung.echt &&
    Date.now() - warteStart < startOptionen.maxWarteMs
  ) {
    await sleep(500);
    fremdJetzt = leseFremd();
    startPruefung = startLastEcht(fremdJetzt.last, fremdJetzt.runnable, { startlast: startlastGrenze });
  }
  const warteS = Number(((Date.now() - warteStart) / 1000).toFixed(1));
  const lastBeiStart = leseLast();
  const runnableBeiStart = leseRunnable();
  const startFremd = fremdStartanteil(lastBeiStart, runnableBeiStart, burnerAnzahl);
  const startTrotzLast = startFremd.last >= startlastGrenze;
  const startGrund = startOptionen.startTrotz
    ? "starttrotz"
    : startTrotzLast
      ? startPruefung.echt
        ? "max-warte"
        : startPruefung.grund
      : "fremd-unter-grenze";
  const startLast = lastBeiStart;
  const t0 = Date.now();
  const laufEnv = { ...process.env };
  if (rotProbe && lauf === 1) laufEnv.HAUSBOARD_BILD_CACHE_FEHLER = "1";
  const res = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, "check-wellens.mjs")], {
    cwd: ROOT,
    env: laufEnv,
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
  const urteil = wrapperLaufUrteil(bericht, { abgebrochen, status: res.status });
  const verworfen = urteil.verworfen;
  const eintrag = {
    lauf,
    abklingenS,
    abklingenLast,
    warteS,
    maxWarteS: startOptionen.maxWarteS,
    startTrotzLast,
    startGrund,
    startRunnable: runnableBeiStart,
    startFremdLast: startFremd.last,
    startFremdRunnable: startFremd.runnable,
    startLast,
    endeLast: leseLast(),
    exit: res.status,
    dauerS,
    zeitlimitMs,
    zeitlimitQuelle,
    gruen: bericht?.gruen ?? null,
    rot: bericht?.rot ?? null,
    erfolg: urteil.erfolg,
    roteGruende: urteil.roteGruende,
    gesamtS: bericht?.gesamtS ?? null,
    verworfen,
    verwerfen: bericht?.verwerfen ?? null,
    last: bericht?.last ?? null,
    lastProbe: bericht?.lastProbe?.zusammenfassung ?? null,
    lastProbePunkte: bericht?.lastProbe?.punkte ?? [],
    bildcache: bericht?.bildcache ?? null,
    bildcacheRotprobe: bericht?.bildcacheRotprobe ?? null,
    navigationsRetries: Array.isArray(bericht?.navigationsRetries) ? bericht.navigationsRetries : [],
    lockHeartbeat: bericht?.lockHeartbeat ?? null,
    kopienJeSkript: bericht?.kosten?.kopienJeSkript ?? null,
    ausgabeEnde: `${res.stdout ?? ""}${res.stderr ?? ""}`.trim().split("\n").slice(-8).join("\n"),
  };
  gesamt.laeufe.push(eintrag);
  console.log(`Navigations-Retries: ${navigationsRetryText(eintrag.navigationsRetries)}.`);
  console.log(
    `Lauf ${lauf}: Start ${startLast} (fremd ${startFremd.last}, runnable ${startFremd.runnable}) -> Ende ${eintrag.endeLast}, Dauer ${dauerS} s, gruen ${eintrag.gruen}, rot ${eintrag.rot}, verworfen=${verworfen}, abgebrochen=${abgebrochen}.`,
  );
  if (urteil.gueltig && urteil.erfolg) {
    gueltige += 1;
    gesamt.gueltige.push(lauf);
    gewaehlt = eintrag;
    if (gueltige >= gueltigeZiel) break;
  } else if (urteil.gueltig) {
    gesamt.roteGueltige.push(lauf);
    const namen = urteil.roteGruende.map((r) => `${r.name}${r.grund ? ` (${r.grund})` : ""}`).join(", ");
    console.log(`  Gueltig, aber rot: ${namen || `rot ${eintrag.rot}`}; rote Gruende gesichert, neuer Versuch.`);
  } else if (verworfen) {
    console.log("  Fremdlastspitze: Lauf verworfen, neuer Versuch.");
  } else {
    console.log("  Lauf abgebrochen: neuer Versuch.");
  }
  // W32 P1: Zwischenstand sofort nach dem Versuch sichern, vor jeder Wartezeit.
  sichereZwischenstand();
}
gesamt.gewaehlt = gewaehlt ? gewaehlt.lauf : null;
gesamt.laufDauerS = gewaehlt && Number.isFinite(Number(gewaehlt.dauerS)) ? Number(gewaehlt.dauerS) : null;
const zielErreicht = Boolean(gewaehlt && gueltige >= gueltigeZiel);
gesamt.abgeschlossen = zielErreicht;
gesamt.abschlussMeldung = zielErreicht
  ? `Abschluss: Ziel erreicht (${gueltige}/${gueltigeZiel} gueltige Laeufe, gewaehlt Lauf ${gewaehlt.lauf}).`
  : `Abschluss: Ziel nicht erreicht (${gueltige}/${gueltigeZiel} gueltige Laeufe, gewaehlt Lauf ${gewaehlt?.lauf ?? "-"}).`;
gesamt.zuletztAktualisiert = new Date().toISOString();
let archiv = null;
if (zielErreicht) {
  try {
    archiv = archiviereLaufbericht(OUT_FILE, gesamt, { basisDir: ROOT, laufDauerS: gesamt.laufDauerS });
    if (archiv?.meldung) gesamt.abschlussMeldung = archiv.meldung;
  } catch (error) {
    console.warn(`Archivieren fehlgeschlagen: ${String(error?.message ?? error)}`);
    gesamt.abschlussMeldung = abschlussMeldungErweitert(gesamt.abschlussMeldung, gesamt.laufDauerS, null);
    sichereZwischenstand();
  }
} else {
  gesamt.abschlussMeldung = abschlussMeldungErweitert(gesamt.abschlussMeldung, gesamt.laufDauerS, null);
  sichereZwischenstand();
}
try {
  aktualisiereUebersichtAbschluss(REPORT_FILE, gesamt, archiv);
} catch {
  // Abschlussmeldung ist Zusatzinformation.
}
console.log(gesamt.abschlussMeldung);
if (archiv?.archiviert) console.log(`Bericht archiviert: ${archiv.relativerPfad ?? archiv.datei}`);
process.exit(zielErreicht ? 0 : 1);
