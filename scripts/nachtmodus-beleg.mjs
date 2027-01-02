#!/usr/bin/env node
/**
 * W17 P3: Nachtmodus-Beleg als voller Gesamtlauf.
 *
 * Startet nacheinander zwei volle Wellenläufe mit der Playwright-Uhr:
 *  - 12:00 Berlin (Tag: data-nacht=0, keine Dimmung)
 *  - 23:00 Berlin (Nacht: data-nacht=1, brightness(0.84) saturate(0.88))
 * und vergleicht danach die Ergebnis-JSONs und Screenshots. Beide Läufe
 * schreiben ihre geänderten JSON- und PNG-Dateien unter
 * screenshots/w17/nachtbeleg/12-uhr bzw. 23-uhr; der Vergleich landet in
 * screenshots/w17/nachtbeleg/vergleich.json und vergleich.md.
 *
 * Aufruf: npm run nacht:beleg
 *         node scripts/nachtmodus-beleg.mjs --lauf 12|23   (nur ein Lauf)
 *         node scripts/nachtmodus-beleg.mjs --vergleich    (nur vergleichen)
 *         node scripts/nachtmodus-beleg.mjs                (beide + Vergleich)
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const SCREENSHOTS = path.join(ROOT, "screenshots");
const BASIS = path.join(SCREENSHOTS, "w18", "nachtbeleg");
const LAEUFE = { 12: "12-uhr", 23: "23-uhr" };
const UHREN = { 12: "12:00", 23: "23:00" };

const args = process.argv.slice(2);
let nurLauf = null;
let nurVergleich = false;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--lauf" && args[i + 1]) {
    nurLauf = args[i + 1].replace(/[^0-9]/g, "");
    i += 1;
  } else if (args[i].startsWith("--lauf=")) {
    nurLauf = args[i].slice("--lauf=".length).replace(/[^0-9]/g, "");
  } else if (args[i] === "--vergleich") {
    nurVergleich = true;
  }
}
if (nurLauf && !LAEUFE[nurLauf]) {
  console.error("Unbekannter Lauf. Erlaubt: --lauf 12 oder --lauf 23.");
  process.exit(2);
}

function loadavg() {
  try {
    return fs.readFileSync("/proc/loadavg", "utf8").trim().split(/\s+/).slice(0, 3).join(" ");
  } catch {
    return "";
  }
}

function alleDateien(dir, endung, out = [], skip = null) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const voll = path.join(dir, e.name);
    if (skip && (voll === skip || voll.startsWith(`${skip}${path.sep}`))) continue;
    if (e.isDirectory()) alleDateien(voll, endung, out, skip);
    else if (e.isFile() && endung.test(e.name)) out.push(voll);
  }
  return out;
}

function laufMachen(nummer) {
  const ordnerName = LAEUFE[nummer];
  const ziel = path.join(BASIS, ordnerName);
  fs.rmSync(ziel, { recursive: true, force: true });
  fs.mkdirSync(ziel, { recursive: true });
  const start = Date.now();
  const loadVorher = loadavg();
  console.log(`Nachtmodus-Beleg: starte Gesamtlauf ${UHREN[nummer]} Berlin …`);
  const res = spawnSync(process.execPath, ["scripts/check-wellens.mjs", "--uhr", UHREN[nummer]], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
    timeout: 20 * 60 * 1000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const ende = Date.now();
  const loadNachher = loadavg();
  const log = `${res.stdout ?? ""}${res.stderr ? `\n${res.stderr}` : ""}`;
  fs.writeFileSync(path.join(ziel, "lauf.log"), log);
  const meta = {
    uhr: UHREN[nummer],
    ordner: ordnerName,
    exitCode: res.status,
    dauerS: Number(((ende - start) / 1000).toFixed(2)),
    loadVorher,
    loadNachher,
    gestartet: new Date(start).toISOString(),
    beendet: new Date(ende).toISOString(),
  };
  fs.writeFileSync(path.join(ziel, "lauf.json"), JSON.stringify(meta, null, 2) + "\n");
  // Alle während des Laufs geschriebenen JSON- und PNG-Dateien sichern.
  let kopiert = 0;
  for (const datei of [
    ...alleDateien(SCREENSHOTS, /\.png$/i, [], BASIS),
    ...alleDateien(SCREENSHOTS, /\.json$/i, [], BASIS),
  ]) {
    let stat;
    try {
      stat = fs.statSync(datei);
    } catch {
      continue;
    }
    if (stat.mtimeMs < start - 2000) continue;
    const rel = path.relative(ROOT, datei);
    const zielDatei = path.join(ziel, rel);
    fs.mkdirSync(path.dirname(zielDatei), { recursive: true });
    fs.copyFileSync(datei, zielDatei);
    kopiert += 1;
  }
  // Bericht immer mitnehmen, auch wenn er vor start geschrieben worden wäre.
  const bericht = path.join(SCREENSHOTS, "wellen", "uebersicht.json");
  if (fs.existsSync(bericht)) {
    const zielBericht = path.join(ziel, "screenshots", "wellen", "uebersicht.json");
    fs.mkdirSync(path.dirname(zielBericht), { recursive: true });
    fs.copyFileSync(bericht, zielBericht);
  }
  meta.kopierteDateien = kopiert;
  fs.writeFileSync(path.join(ziel, "lauf.json"), JSON.stringify(meta, null, 2) + "\n");
  console.log(`  exit=${meta.exitCode}, ${meta.dauerS} s, Last ${loadVorher} → ${loadNachher}, ${kopiert} Dateien gesichert.`);
  return meta;
}

// W18 P3: Feste Schwellen fuer den Nachtbeleg. Echte Pruefaussagen (ok, rot,
// status, gruen, ergebnis, failed, fehler, anzahl, pass, bestanden) duerfen nie
// abweichen. Reine Detailabweichungen (Zeiten, Reihenfolgen, Texte) sind bis
// zu diesen festen Grenzen erlaubt und werden im Bericht ausgewiesen.
const SCHWELLEN = {
  detailDateienMax: 10,
  detailFelderGesamtMax: 1500,
  detailFelderJeDateiMax: 1200,
  pruefaussagenAbweichungenMax: 0,
  jsonUnlesbarMax: 0,
  screenshotPaareMin: 3,
  screenshotNachtDunklerMin: 3,
  screenshotBeispieleMax: 8,
};
const KRITISCHE_JSON_KEYS = /(^|\.)(ok|rot|status|gruen|ergebnis|failed|failures|fehler|anzahl|pass|bestanden)$/i;

const DYNAMISCHE_SCHLUESSEL =
  /^(generatedAt|erstellt|stand|gesamtMs|gesamtS|scanDauerS|dauerSekunden|dauerMs|dauerS|tail|ms|s|gemessenMs|mittelMs|mittelMsNormiert|letzterMs|laeufe|last|lastVorher|lastNachher|dauer|uhrIso|quellenindex|startreihenfolge|loadVorher|loadNachher|gestartet|beendet)$/i;

function normalisiere(wert, pfad = "", diffs = []) {
  if (Array.isArray(wert)) {
    const liste = wert.map((x, i) => normalisiere(x, `${pfad}[${i}]`, diffs));
    // Ergebnislisten mit Namen (z. B. w8-p4) laufen parallel und kommen in
    // wechselnder Reihenfolge an; für den Vergleich zählt die Menge.
    if (liste.length > 1 && liste.every((x) => x && typeof x === "object" && typeof x.name === "string")) {
      return [...liste].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }
    return liste;
  }
  if (wert && typeof wert === "object") {
    const out = {};
    for (const key of Object.keys(wert).sort()) {
      if (DYNAMISCHE_SCHLUESSEL.test(key)) continue;
      out[key] = normalisiere(wert[key], pfad ? `${pfad}.${key}` : key, diffs);
    }
    return out;
  }
  return wert;
}

function vergleicheJsonWert(a, b, pfad, diffs) {
  if (diffs.length >= 5000) return true;
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) {
    diffs.push(pfad || "(wurzel)");
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    diffs.push(pfad || "(wurzel)");
    return false;
  }
  if (Array.isArray(a)) {
    if (a.length !== b.length) {
      diffs.push(`${pfad}(Länge ${a.length}≠${b.length})`);
      return false;
    }
    let ok = true;
    for (let i = 0; i < a.length; i += 1) {
      if (!vergleicheJsonWert(a[i], b[i], `${pfad}[${i}]`, diffs)) ok = false;
    }
    return ok;
  }
  if (typeof a === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let ok = true;
    for (const key of keys) {
      if (!vergleicheJsonWert(a[key], b[key], pfad ? `${pfad}.${key}` : key, diffs)) ok = false;
    }
    return ok;
  }
  diffs.push(pfad || "(wurzel)");
  return false;
}

async function bildWerte(datei) {
  const { default: sharp } = await import("sharp");
  const meta = await sharp(datei).metadata();
  const roh = await sharp(datei).resize(128, null, { fit: "inside" }).greyscale().raw().toBuffer();
  let summe = 0;
  for (let i = 0; i < roh.length; i += 1) summe += roh[i];
  return { breite: meta.width ?? 0, hoehe: meta.height ?? 0, grau: roh, mittel: roh.length ? summe / roh.length : 0 };
}

async function vergleichen() {
  const tagDir = path.join(BASIS, LAEUFE[12]);
  const nachtDir = path.join(BASIS, LAEUFE[23]);
  const fehler = [];
  const meta = {};
  for (const nr of ["12", "23"]) {
    const datei = path.join(BASIS, LAEUFE[nr], "lauf.json");
    if (!fs.existsSync(datei)) {
      fehler.push(`Lauf ${nr} fehlt (${path.relative(ROOT, datei)}). Zuerst --lauf ${nr} ausführen.`);
      continue;
    }
    meta[nr] = JSON.parse(fs.readFileSync(datei, "utf8"));
  }
  if (fehler.length > 0) {
    for (const f of fehler) console.error(f);
    process.exit(1);
  }

  const uebersicht = {};
  for (const nr of ["12", "23"]) {
    const datei = path.join(BASIS, LAEUFE[nr], "screenshots", "wellen", "uebersicht.json");
    uebersicht[nr] = fs.existsSync(datei) ? JSON.parse(fs.readFileSync(datei, "utf8")) : null;
  }
  const ergebnisListe = (j) =>
    j && Array.isArray(j.ergebnisse)
      ? j.ergebnisse.map((e) => ({ name: e.name, ok: e.ok, exitCode: e.exitCode, gruppe: e.gruppe }))
      : [];
  const listeTag = ergebnisListe(uebersicht[12]);
  const listeNacht = ergebnisListe(uebersicht[23]);
  const uebersichtGleich =
    listeTag.length > 0 &&
    listeTag.length === listeNacht.length &&
    listeTag.every((e, i) => JSON.stringify(e) === JSON.stringify(listeNacht[i]));
  if (meta[12].exitCode !== 0) fehler.push(`Lauf 12:00 ist rot (Exit ${meta[12].exitCode}).`);
  if (meta[23].exitCode !== 0) fehler.push(`Lauf 23:00 ist rot (Exit ${meta[23].exitCode}).`);
  if (!uebersicht[12] || uebersicht[12].rot !== 0 || uebersicht[12].gesamt !== uebersicht[12].gruen) {
    fehler.push("Lauf 12:00: Bericht nicht vollständig grün.");
  }
  if (!uebersicht[23] || uebersicht[23].rot !== 0 || uebersicht[23].gesamt !== uebersicht[23].gruen) {
    fehler.push("Lauf 23:00: Bericht nicht vollständig grün.");
  }
  if (!uebersichtGleich) fehler.push("Ergebnisstatus in uebersicht.json unterscheidet sich zwischen 12:00 und 23:00.");

  // Ergebnis-JSONs vergleichen.
  const jsonTag = new Map(
    alleDateien(tagDir, /\.json$/i)
      .filter((p) => !p.endsWith("lauf.json"))
      .map((p) => [path.relative(tagDir, p), p]),
  );
  const jsonNacht = new Map(
    alleDateien(nachtDir, /\.json$/i)
      .filter((p) => !p.endsWith("lauf.json"))
      .map((p) => [path.relative(nachtDir, p), p]),
  );
  const jsonVergleich = [];
  for (const [rel, tagDatei] of [...jsonTag.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!jsonNacht.has(rel)) continue;
    let tagJson;
    let nachtJson;
    try {
      tagJson = JSON.parse(fs.readFileSync(tagDatei, "utf8"));
      nachtJson = JSON.parse(fs.readFileSync(jsonNacht.get(rel), "utf8"));
    } catch (error) {
      jsonVergleich.push({ datei: rel, gleich: false, fehler: `JSON nicht lesbar: ${String(error?.message ?? error).slice(0, 80)}` });
      continue;
    }
    const a = normalisiere(tagJson);
    const b = normalisiere(nachtJson);
    const diffs = [];
    const gleich = vergleicheJsonWert(a, b, "", diffs);
    jsonVergleich.push({
      datei: rel,
      gleich,
      abweichendeFelder: diffs.slice(0, 12),
      abweichendeFelderAnzahl: diffs.length,
      pruefaussageAbweichend: !rel.endsWith("uebersicht.json") && diffs.some((f) => KRITISCHE_JSON_KEYS.test(f)),
    });
  }
  const jsonUngleich = jsonVergleich.filter((j) => !j.gleich);

  // Screenshots vergleichen (Helligkeit Tag/Nacht + Pixelabweichung).
  const pngTag = new Map(
    alleDateien(tagDir, /\.png$/i).map((p) => [path.relative(tagDir, p), p]),
  );
  const pngNacht = new Map(
    alleDateien(nachtDir, /\.png$/i).map((p) => [path.relative(nachtDir, p), p]),
  );
  const bildVergleich = [];
  const beispiele = path.join(BASIS, "beispiele");
  fs.rmSync(beispiele, { recursive: true, force: true });
  for (const [rel, tagDatei] of [...pngTag.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!pngNacht.has(rel)) continue;
    const nachtDatei = pngNacht.get(rel);
    let tag;
    let nacht;
    try {
      tag = await bildWerte(tagDatei);
      nacht = await bildWerte(nachtDatei);
    } catch (error) {
      bildVergleich.push({ datei: rel, fehler: String(error?.message ?? error).slice(0, 100) });
      continue;
    }
    const verhaeltnis = tag.mittel > 0 ? nacht.mittel / tag.mittel : 1;
    let abweichend = 0;
    const n = Math.min(tag.grau.length, nacht.grau.length);
    for (let i = 0; i < n; i += 1) if (Math.abs(tag.grau[i] - nacht.grau[i]) > 8) abweichend += 1;
    const pixelAnteil = n > 0 ? abweichend / n : 0;
    bildVergleich.push({
      datei: rel,
      breite: tag.breite,
      hoehe: tag.hoehe,
      tagMittel: Number(tag.mittel.toFixed(2)),
      nachtMittel: Number(nacht.mittel.toFixed(2)),
      verhaeltnisNachtZuTag: Number(verhaeltnis.toFixed(4)),
      pixelAbweichung: Number(pixelAnteil.toFixed(4)),
      nachtDunkler: verhaeltnis < 0.97 && pixelAnteil > 0.01,
    });
  }
  const nachtDunkler = bildVergleich.filter((b) => b.nachtDunkler);
  // Beispiele: deutlich dunklere, stabile Seiten (max. 8).
  const kandidaten = nachtDunkler
    .filter((b) => b.verhaeltnisNachtZuTag >= 0.7 && b.verhaeltnisNachtZuTag <= 0.95 && b.pixelAbweichung >= 0.1)
    .sort((a, b) => b.pixelAbweichung - a.pixelAbweichung);
  const gewaehlt = [];
  for (const k of kandidaten) {
    if (gewaehlt.length >= SCHWELLEN.screenshotBeispieleMax) break;
    if (gewaehlt.some((g) => g.datei.split("/").pop() === k.datei.split("/").pop())) continue;
    gewaehlt.push(k);
    for (const [ordner, quelle] of [
      [LAEUFE[12], pngTag.get(k.datei)],
      [LAEUFE[23], pngNacht.get(k.datei)],
    ]) {
      const ziel = path.join(beispiele, ordner, k.datei);
      fs.mkdirSync(path.dirname(ziel), { recursive: true });
      fs.copyFileSync(quelle, ziel);
    }
  }
  if (nachtDunkler.length < SCHWELLEN.screenshotNachtDunklerMin) {
    fehler.push(
      `Nur ${nachtDunkler.length} Screenshot-Paare sind bei 23:00 messbar dunkler als bei 12:00 (mindestens ${SCHWELLEN.screenshotNachtDunklerMin} erwartet).`,
    );
  }
  if (bildVergleich.length < SCHWELLEN.screenshotPaareMin) {
    fehler.push(`Zu wenige gemeinsame Screenshot-Paare (${bildVergleich.length}, mindestens ${SCHWELLEN.screenshotPaareMin}).`);
  }
  // Abweichende JSON-Details nur dann rot, wenn eine Ergebnisdatei ihre Aussage
  // verliert oder die festen Detail-Schwellen ueberschritten werden.
  const kritischeJsonDiffs = jsonVergleich.filter((j) => j.pruefaussageAbweichend);
  const unlesbareJson = jsonVergleich.filter((j) => Boolean(j.fehler));
  const detailJson = jsonVergleich.filter(
    (j) => !j.gleich && !j.fehler && !j.datei.endsWith("uebersicht.json") && !j.pruefaussageAbweichend,
  );
  const detailFelderGesamt = detailJson.reduce((summe, j) => summe + (j.abweichendeFelderAnzahl ?? 0), 0);
  const detailFelderJeDateiMax = detailJson.reduce((max, j) => Math.max(max, j.abweichendeFelderAnzahl ?? 0), 0);
  if (jsonVergleich.length < SCHWELLEN.screenshotPaareMin) {
    fehler.push(`Zu wenige gemeinsame Ergebnis-JSONs (${jsonVergleich.length}, mindestens ${SCHWELLEN.screenshotPaareMin}).`);
  }
  if (unlesbareJson.length > SCHWELLEN.jsonUnlesbarMax) {
    fehler.push(`Unlesbare Ergebnis-JSONs: ${unlesbareJson.map((j) => j.datei).join(", ")}.`);
  }
  if (kritischeJsonDiffs.length > SCHWELLEN.pruefaussagenAbweichungenMax) {
    fehler.push(`Ergebnis-JSONs weichen in Prüfaussagen ab: ${kritischeJsonDiffs.map((j) => j.datei).join(", ")}.`);
  }
  if (
    detailJson.length > SCHWELLEN.detailDateienMax ||
    detailFelderGesamt > SCHWELLEN.detailFelderGesamtMax ||
    detailFelderJeDateiMax > SCHWELLEN.detailFelderJeDateiMax
  ) {
    fehler.push(
      `JSON-Detailabweichungen über Schwelle: ${detailJson.length} Dateien (max ${SCHWELLEN.detailDateienMax}), ${detailFelderGesamt} Felder gesamt (max ${SCHWELLEN.detailFelderGesamtMax}), ${detailFelderJeDateiMax} je Datei (max ${SCHWELLEN.detailFelderJeDateiMax}).`,
    );
  }

  const vergleich = {
    erstellt: new Date().toISOString(),
    tag: {
      uhr: "12:00 Berlin",
      exitCode: meta[12].exitCode,
      dauerS: meta[12].dauerS,
      loadVorher: meta[12].loadVorher,
      loadNachher: meta[12].loadNachher,
      gesamt: uebersicht[12]?.gesamt ?? null,
      gruen: uebersicht[12]?.gruen ?? null,
      rot: uebersicht[12]?.rot ?? null,
      uhrIso: uebersicht[12]?.uhrIso ?? null,
    },
    nacht: {
      uhr: "23:00 Berlin",
      exitCode: meta[23].exitCode,
      dauerS: meta[23].dauerS,
      loadVorher: meta[23].loadVorher,
      loadNachher: meta[23].loadNachher,
      gesamt: uebersicht[23]?.gesamt ?? null,
      gruen: uebersicht[23]?.gruen ?? null,
      rot: uebersicht[23]?.rot ?? null,
      uhrIso: uebersicht[23]?.uhrIso ?? null,
    },
    ergebnisStatusGleich: uebersichtGleich,
    schwellen: SCHWELLEN,
    json: {
      gemeinsam: jsonVergleich.length,
      gleich: jsonVergleich.filter((j) => j.gleich).length,
      ungleich: jsonUngleich.length,
      pruefaussagenAbweichend: kritischeJsonDiffs.map((j) => j.datei),
      detailDateien: detailJson.length,
      detailFelderGesamt,
      detailFelderJeDateiMax,
      dateien: jsonVergleich,
    },
    screenshots: {
      gemeinsam: bildVergleich.length,
      nachtDunkler: nachtDunkler.length,
      beispiele: gewaehlt.map((b) => b.datei),
      dateien: bildVergleich,
    },
    fehler,
    ok: fehler.length === 0,
  };
  fs.writeFileSync(path.join(BASIS, "vergleich.json"), JSON.stringify(vergleich, null, 2) + "\n");

  const md = [];
  md.push("# Nachtmodus-Beleg W18");
  md.push("");
  md.push(`Erstellt: ${vergleich.erstellt}`);
  md.push("");
  md.push("| Lauf | Uhr Berlin | Ergebnis | Dauer | VM-Last vorher → nachher |");
  md.push("|---|---|---|---|---|");
  for (const [nr, label] of [["12", "Tag"], ["23", "Nacht"]]) {
    const v = nr === "12" ? vergleich.tag : vergleich.nacht;
    md.push(
      `| ${label} | ${v.uhr} (${v.uhrIso ?? "—"}) | ${v.gruen}/${v.gesamt} grün, ${v.rot} rot, Exit ${v.exitCode} | ${v.dauerS} s | ${v.loadVorher} → ${v.loadNachher} |`,
    );
  }
  md.push("");
  md.push(`Ergebnisstatus gleich: ${uebersichtGleich ? "ja" : "nein"}`);
  md.push(`Ergebnis-JSONs: ${vergleich.json.gleich} von ${vergleich.json.gemeinsam} nach Normalisierung gleich, ${vergleich.json.ungleich} mit Detailabweichung.`);
  md.push(`Screenshots: ${vergleich.screenshots.gemeinsam} gemeinsame Paare, davon ${vergleich.screenshots.nachtDunkler} bei 23:00 messbar dunkler.`);
  md.push("");
  md.push("## Feste Schwellen (W18 P3)");
  md.push("");
  md.push(`- Detaildateien: ${detailJson.length} / max ${SCHWELLEN.detailDateienMax}`);
  md.push(`- Detailfelder gesamt: ${detailFelderGesamt} / max ${SCHWELLEN.detailFelderGesamtMax}`);
  md.push(`- Detailfelder je Datei: ${detailFelderJeDateiMax} / max ${SCHWELLEN.detailFelderJeDateiMax}`);
  md.push(`- Prüfaussagen-Abweichungen: ${kritischeJsonDiffs.length} / max ${SCHWELLEN.pruefaussagenAbweichungenMax}`);
  md.push(`- Screenshot-Paare: ${vergleich.screenshots.gemeinsam} / min ${SCHWELLEN.screenshotPaareMin}; dunkler: ${vergleich.screenshots.nachtDunkler} / min ${SCHWELLEN.screenshotNachtDunklerMin}`);
  md.push("");
  md.push("## Screenshot-Paare mit Nachtwirkung (Auswahl)");
  md.push("");
  md.push("| Datei | Tag-Mittel | Nacht-Mittel | Verhältnis Nacht/Tag | Pixelabweichung |");
  md.push("|---|---|---|---|---|");
  for (const b of gewaehlt) {
    md.push(
      `| ${b.datei} | ${b.tagMittel} | ${b.nachtMittel} | ${b.verhaeltnisNachtZuTag} | ${(b.pixelAbweichung * 100).toFixed(2)} % |`,
    );
  }
  md.push("");
  if (jsonUngleich.length > 0) {
    md.push("## JSON-Detailabweichungen (keine Prüfaussage)");
    md.push("");
    for (const j of jsonUngleich) md.push(`- ${j.datei}: ${j.abweichendeFelder.join(", ") || "—"}`);
    md.push("");
  }
  md.push(`Gesamt: ${vergleich.ok ? "grün" : "rot"}${fehler.length ? ` (${fehler.map((f) => f).join("; ")})` : ""}`);
  fs.writeFileSync(path.join(BASIS, "vergleich.md"), md.join("\n") + "\n");

  console.log("");
  console.log(`Tag   12:00: ${vergleich.tag.gruen}/${vergleich.tag.gesamt} grün, ${vergleich.tag.dauerS} s, Last ${vergleich.tag.loadVorher} → ${vergleich.tag.loadNachher}`);
  console.log(`Nacht 23:00: ${vergleich.nacht.gruen}/${vergleich.nacht.gesamt} grün, ${vergleich.nacht.dauerS} s, Last ${vergleich.nacht.loadVorher} → ${vergleich.nacht.loadNachher}`);
  console.log(
    `JSON: ${vergleich.json.gleich}/${vergleich.json.gemeinsam} nach Normalisierung gleich; Prüfaussagen gleich=${uebersichtGleich ? "ja" : "nein"}, Detailabweichungen in ${vergleich.json.ungleich} Dateien`,
  );
  console.log(`Screenshots: ${vergleich.screenshots.nachtDunkler}/${vergleich.screenshots.gemeinsam} bei 23:00 dunkler, ${gewaehlt.length} Beispiele gesichert`);
  console.log(
    `Schwellen: Detail ${detailJson.length}/${SCHWELLEN.detailDateienMax} Dateien, ${detailFelderGesamt}/${SCHWELLEN.detailFelderGesamtMax} Felder, ${detailFelderJeDateiMax}/${SCHWELLEN.detailFelderJeDateiMax} je Datei; Prüfaussagen abweichend ${kritischeJsonDiffs.length}/${SCHWELLEN.pruefaussagenAbweichungenMax}`,
  );
  console.log(`Bericht: screenshots/w18/nachtbeleg/vergleich.json und vergleich.md`);
  for (const f of fehler) console.error(`FEHLER: ${f}`);
  process.exit(vergleich.ok ? 0 : 1);
}

if (nurLauf) {
  const meta = laufMachen(nurLauf);
  process.exit(meta.exitCode === 0 ? 0 : 1);
}
if (nurVergleich) {
  await vergleichen();
} else {
  const tag = laufMachen("12");
  const nacht = laufMachen("23");
  if (tag.exitCode !== 0 || nacht.exitCode !== 0) {
    console.error(`Mindestens ein Lauf ist rot (Tag Exit ${tag.exitCode}, Nacht Exit ${nacht.exitCode}).`);
    process.exit(1);
  }
  await vergleichen();
}
