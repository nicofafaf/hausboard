import fs from "node:fs";
import path from "node:path";

/**
 * W27 P4: Start-Wartefenster des 12-Burner-Wrappers.
 * Standard 30 s statt 180 s; --max-warte setzt die Sekunden, --starttrotz
 * startet sofort trotz Last ueber der Startgrenze. Die Verwerfen-Pruefung
 * laeuft ab der ersten Probe.
 */
export function burnerStartOptionen(maxWarteS = 30, startTrotz = false) {
  const s = Number(maxWarteS);
  const sekunden = Number.isFinite(s) && s >= 0 ? s : 30;
  return { maxWarteS: sekunden, maxWarteMs: Math.round(sekunden * 1000), startTrotz: Boolean(startTrotz) };
}

/**
 * W28 P3: Ist die 1-min-Startlast wirklich aktuelle Host-Last?
 * Eine hohe 1-min-Last bei wenigen laufbereiten Prozessen ist abklingende
 * Vergangenheit; dann muss der Wrapper nicht warten.
 */
export function startLastEcht(last, runnable, optionen = {}) {
  const grenze = Number(optionen.startlast ?? 1.2);
  const minRunnable = Number(optionen.minRunnable ?? 3);
  const l = Number(last) || 0;
  const r = Number(runnable) || 0;
  if (!(l >= grenze)) return { echt: false, grund: "last-unter-grenze" };
  if (r < minRunnable) return { echt: false, grund: "last-abgeklungen" };
  return { echt: true, grund: "host-last" };
}

/**
 * W29 P4: Urteil fuer einen Wrapper-Lauf. Gueltige, aber rote Laeufe sind kein
 * Endstand; ihre roten Gruende werden fuer den Bericht gesichert.
 */
export function wrapperLaufUrteil(bericht, optionen = {}) {
  const abgebrochen = Boolean(optionen.abgebrochen);
  const status = optionen.status;
  if (abgebrochen || !bericht) {
    return { abgebrochen: true, verworfen: false, gueltig: false, erfolg: false, roteGruende: [] };
  }
  const verworfen = Boolean(bericht.verwerfen?.verworfen);
  const rote = Array.isArray(bericht.ergebnisse) ? bericht.ergebnisse.filter((e) => !e?.ok) : [];
  const roteGruende = rote.map((e) => ({
    name: e.name ?? "?",
    grund: e.grund ?? "",
    tail: String(e.tail ?? "").split("\n").slice(-6).join("\n"),
  }));
  // W33 P3/P5: lockHeartbeat und Bildcache-Rotprobe sind eigene Berichtsfelder
  // ohne 38. Check; ein roter Befund muss trotzdem als roter Grund gesichert
  // werden, auch wenn die 37er-Liste gruen ist.
  if (bericht.bildcacheRotprobe && !bericht.bildcacheRotprobe.ok) {
    roteGruende.push({
      name: "Bildcache-Rotprobe",
      grund: `Rotprobe rot: ${(bericht.bildcacheRotprobe.gruende ?? []).join("; ") || bericht.bildcacheRotprobe.fehler || "unbekannt"}`,
      tail: "",
    });
  }
  if (bericht.lockHeartbeat && !bericht.lockHeartbeat.ok) {
    roteGruende.push({
      name: "Lock-Heartbeat",
      grund: `Heartbeat rot: ${bericht.lockHeartbeat.fehler ?? "unbekannt"}`,
      tail: "",
    });
  }
  // W39 P1: steigt die Warnungszahl ueber zwei Laeufe, ist der Lauf rot.
  const warnTrend = bericht.lockHeartbeat?.warnTrend;
  const warnZahlen = Array.isArray(warnTrend?.warnungAnzahl) ? warnTrend.warnungAnzahl.map(Number) : [];
  if (
    bericht.lockHeartbeat?.ok !== false &&
    warnTrend?.warnungTrend?.trend === "steigend" &&
    warnZahlen.length >= 2 &&
    warnZahlen[warnZahlen.length - 1] > warnZahlen[warnZahlen.length - 2]
  ) {
    const warnungen = Array.isArray(warnTrend.letzteWarnungen) ? warnTrend.letzteWarnungen : [];
    roteGruende.push({
      name: "Lock-Heartbeat-Warnungen",
      grund: `Warnungszahl steigt ueber zwei Laeufe: ${warnZahlen[warnZahlen.length - 2]} -> ${warnZahlen[warnZahlen.length - 1]}${warnungen.length > 0 ? ` (${warnungen.join(" | ")})` : ""}`,
      tail: "",
    });
  }
  // W40 P3: Warnungen der Bildcache-Archivrotation sind ein roter Grund.
  const archivWarnungen = Array.isArray(bericht.bildcacheArchivWarnungen) ? bericht.bildcacheArchivWarnungen : [];
  if (archivWarnungen.length > 0) {
    roteGruende.push({
      name: "Bildcache-Archiv-Rotation",
      grund: `Archivrotation: ${archivWarnungen.join(" | ")}`,
      tail: "",
    });
  }
  const rot = Math.max(Number(bericht.rot ?? 0) || 0, roteGruende.length);
  const erfolg = !verworfen && status === 0 && rot === 0;
  return { abgebrochen: false, verworfen, gueltig: !verworfen, erfolg, roteGruende };
}

/**
 * W29 P5: Startlast auf den Fremdanteil stuetzen. Eigene Burner sind bereits
 * gestartet; ihre Zahl wird aus 1-min-Last und laufbereiten Prozessen entfernt.
 */
export function fremdStartanteil(gesamtLast, runnable, eigeneBurner = 0) {
  const eigene = Math.max(0, Number(eigeneBurner) || 0);
  const last = Math.max(0, Math.round(((Number(gesamtLast) || 0) - eigene) * 100) / 100);
  const fremdRunnable = Math.max(0, Math.round(((Number(runnable) || 0) - eigene) * 100) / 100);
  return { last, runnable: fremdRunnable, eigene };
}

/**
 * W31 P1: Eigenes Abklingen zwischen Wrapper-Versuchen. Die 1-min-Last der
 * eigenen Burner des Vorlaufs zaehlt nach dem Beenden noch kurz als Last.
 * Die Linux-1-min-Last klingt mit tau = 60 s ab; gewartet wird, bis der
 * geschaetzte Eigenanteil hoechstens maxRestLast betraegt.
 */
export function eigenesAbklingen(burnerAnzahl, optionen = {}) {
  const eigene = Math.max(0, Number(burnerAnzahl) || 0);
  const maxRestLast = Math.max(0.1, Number(optionen.maxRestLast ?? 4) || 4);
  const tauS = Math.max(1, Number(optionen.tauS ?? 60) || 60);
  if (eigene <= maxRestLast) return { ms: 0, s: 0, maxRestLast, tauS };
  const s = Math.round(tauS * Math.log(eigene / maxRestLast));
  return { ms: s * 1000, s, maxRestLast, tauS };
}

/**
 * W32 P1: Wrapper-Bericht je Versuch atomar schreiben. Ein Abbruch oder
 * Beenden in der Wartezeit zwischen zwei Versuchen verliert so nicht die
 * Messwerte der bisherigen Laeufe.
 */
export const LAUFBERICHT_SCHEMA_VERSION = 1;

export function schreibeLaufbericht(datei, gesamt) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(gesamt, null, 2));
  fs.renameSync(tmp, datei);
}

/**
 * W33 P1: JSON-Schema fuer burner-laeufe.json pruefen.
 * Pflichtfelder und Typen werden streng geprueft; ein kaputter Eintrag in
 * `laeufe` wird herausgefiltert und in `kaputteLaeufe` gemeldet, damit der
 * Rest des Berichts fuer die Fortsetzung nutzbar bleibt.
 */
const LAUFBERICHT_TOP = [
  ["schemaVersion", "number"],
  ["erstellt", "string"],
  ["burner", "number"],
  ["startlastGrenze", "number"],
  ["maxWarteS", "number"],
  ["startTrotz", "boolean"],
  ["versuche", "number"],
  ["gueltigeZiel", "number"],
  ["zeitlimitMs", "number"],
  ["rotProbe", "boolean"],
  ["abgeschlossen", "boolean"],
  ["laeufe", "array"],
  ["gewaehlt", "number|null"],
  ["gueltige", "array"],
  ["roteGueltige", "array"],
];
function typPasst(wert, typ) {
  if (typ === "array") return Array.isArray(wert);
  if (typ === "number") return typeof wert === "number" && Number.isFinite(wert);
  if (typ === "number|null") return wert === null || (typeof wert === "number" && Number.isFinite(wert));
  if (typ === "boolean") return typeof wert === "boolean";
  if (typ === "string") return typeof wert === "string" && wert.length > 0;
  return true;
}
function pruefeLaufEintrag(eintrag) {
  const fehler = [];
  if (!eintrag || typeof eintrag !== "object" || Array.isArray(eintrag)) return { ok: false, fehler: ["Eintrag ist kein Objekt"] };
  const pflicht = [
    ["lauf", "number"],
    ["dauerS", "number"],
    ["startLast", "number"],
    ["endeLast", "number"],
    ["exit", "number|null"],
    ["erfolg", "boolean"],
    ["verworfen", "boolean"],
    ["gruen", "number|null"],
    ["rot", "number|null"],
    ["roteGruende", "array"],
    ["ausgabeEnde", "string"],
  ];
  for (const [feld, typ] of pflicht) {
    if (!(feld in eintrag)) fehler.push(`Feld ${feld} fehlt`);
    else if (!typPasst(eintrag[feld], typ)) fehler.push(`Feld ${feld} hat falschen Typ (${typ})`);
  }
  if (typeof eintrag.lauf === "number" && (!Number.isInteger(eintrag.lauf) || eintrag.lauf < 1)) fehler.push("Feld lauf muss positive ganze Zahl sein");
  if (typeof eintrag.dauerS === "number" && eintrag.dauerS < 0) fehler.push("Feld dauerS darf nicht negativ sein");
  return { ok: fehler.length === 0, fehler };
}

export function pruefeLaufberichtSchema(roh) {
  const fehler = [];
  if (!roh || typeof roh !== "object" || Array.isArray(roh)) {
    return { ok: false, fehler: ["Wurzel ist kein Objekt"], bericht: null, kaputteLaeufe: [] };
  }
  // W34 P2: Alte Berichte ohne schemaVersion/abgeschlossen bleiben lesbar;
  // neue Felder werden mit Defaults ergaenzt und unten aus den Laeufen berechnet.
  const rohMitDefaults = { schemaVersion: LAUFBERICHT_SCHEMA_VERSION, abgeschlossen: false, ...roh };
  for (const [feld, typ] of LAUFBERICHT_TOP) {
    if (!(feld in rohMitDefaults)) fehler.push(`Pflichtfeld ${feld} fehlt`);
    else if (!typPasst(rohMitDefaults[feld], typ)) fehler.push(`Feld ${feld} hat falschen Typ (${typ})`);
  }
  if (rohMitDefaults.schemaVersion !== LAUFBERICHT_SCHEMA_VERSION) {
    fehler.push(`schemaVersion ${rohMitDefaults.schemaVersion} wird nicht unterstuetzt (erwartet ${LAUFBERICHT_SCHEMA_VERSION})`);
  }
  if (fehler.length > 0) return { ok: false, fehler, bericht: null, kaputteLaeufe: [] };
  const kaputteLaeufe = [];
  const gesehen = new Set();
  const laeufe = [];
  rohMitDefaults.laeufe.forEach((eintrag, index) => {
    const pruefung = pruefeLaufEintrag(eintrag);
    if (pruefung.ok && gesehen.has(eintrag.lauf)) {
      pruefung.ok = false;
      pruefung.fehler = [`lauf ${eintrag.lauf} doppelt`];
    }
    if (!pruefung.ok) {
      kaputteLaeufe.push({ index, lauf: eintrag && typeof eintrag === "object" ? eintrag.lauf ?? null : null, fehler: pruefung.fehler });
      return;
    }
    gesehen.add(eintrag.lauf);
    laeufe.push(eintrag);
  });
  const erfolgLaeufe = laeufe.filter((l) => l.erfolg === true && l.verworfen !== true);
  const gueltige = [...new Set(erfolgLaeufe.map((l) => l.lauf))].sort((a, b) => a - b);
  const rotGueltigeAusEintraegen = laeufe
    .filter((l) => l.erfolg !== true && l.verworfen !== true && l.exit === 0)
    .map((l) => l.lauf);
  const roteGueltige = [...new Set([...rohMitDefaults.roteGueltige.filter((n) => typeof n === "number" && gesehen.has(n)), ...rotGueltigeAusEintraegen])].sort((a, b) => a - b);
  const gueltigGesetzt = typeof rohMitDefaults.gewaehlt === "number" && gueltige.includes(rohMitDefaults.gewaehlt);
  const gewaehlt = gueltigGesetzt ? rohMitDefaults.gewaehlt : (gueltige.length > 0 ? gueltige[gueltige.length - 1] : null);
  const ziel = Math.max(1, Number(rohMitDefaults.gueltigeZiel) || 1);
  const abgeschlossen = gueltige.length >= ziel && gewaehlt !== null;
  const bericht = { ...rohMitDefaults, laeufe, gueltige, roteGueltige, gewaehlt, abgeschlossen };
  return { ok: kaputteLaeufe.length === 0 && fehler.length === 0, fehler, bericht, kaputteLaeufe };
}

/** W33 P1: Fortsetzungsplan aus einem validierten/bereinigten Bericht. */
export function fortsetzungAusBericht(bericht, optionen = {}) {
  const laeufe = Array.isArray(bericht?.laeufe) ? [...bericht.laeufe].sort((a, b) => a.lauf - b.lauf) : [];
  const letzterLauf = laeufe.reduce((max, l) => Math.max(max, Number(l.lauf) || 0), 0);
  const gueltige = laeufe.filter((l) => l.erfolg === true && l.verworfen !== true).map((l) => l.lauf);
  const roteGueltige = laeufe
    .filter((l) => l.erfolg !== true && l.verworfen !== true && l.exit === 0)
    .map((l) => l.lauf);
  const ziel = Math.max(1, Number(optionen.gueltigeZiel ?? bericht?.gueltigeZiel ?? 1) || 1);
  const gewaehlt = typeof bericht?.gewaehlt === "number" && gueltige.includes(bericht.gewaehlt)
    ? bericht.gewaehlt
    : (gueltige.length > 0 ? gueltige[gueltige.length - 1] : null);
  return {
    laeufe,
    gueltige,
    roteGueltige,
    gewaehlt,
    letzterLauf,
    naechsterLauf: letzterLauf + 1,
    gueltigeZiel: ziel,
    abgeschlossen: gueltige.length >= ziel && gewaehlt !== null,
  };
}

/** W36 P5: Relative Archivangabe (POSIX-Trenner) fuer Meldung und Bericht. */
export function relativerArchivPfad(datei, basisDir = process.cwd()) {
  if (!datei) return null;
  return path.relative(basisDir || process.cwd(), datei).split(path.sep).join("/");
}

/** W36 P5: Abschlussmeldung um Laufdauer und relativen Archivpfad ergaenzen. */
export function abschlussMeldungErweitert(meldung, dauerS, archivPfad = null) {
  const basis = String(meldung ?? "").trim().replace(/[.;]+$/, "");
  const zusatz = [];
  const dauer = Number(dauerS);
  if (dauerS !== null && dauerS !== undefined && Number.isFinite(dauer) && dauer >= 0) zusatz.push(`Laufdauer ${dauer} s`);
  if (archivPfad) zusatz.push(`Archiv ${archivPfad}`);
  if (zusatz.length === 0) return basis ? `${basis}.` : "";
  return basis ? `${basis}; ${zusatz.join(", ")}.` : `${zusatz.join(", ")}.`;
}

/** W36 P5: Maximal die letzten 10 Archivdateien behalten. */
export const ARCHIV_MAX_DATEIEN = 10;

function laufDauerAusBericht(gesamt) {
  if (gesamt?.laufDauerS !== null && gesamt?.laufDauerS !== undefined && Number.isFinite(Number(gesamt.laufDauerS))) {
    return Number(gesamt.laufDauerS);
  }
  const gewaehlt = Array.isArray(gesamt?.laeufe) ? gesamt.laeufe.find((l) => l?.lauf === gesamt?.gewaehlt) : null;
  return Number.isFinite(Number(gewaehlt?.dauerS)) ? Number(gewaehlt.dauerS) : null;
}

/** W35 P5/W36 P5: Erfolgreichen Laufbericht atomar ins Archiv rotieren, aktive Datei entfernen und auf 10 Dateien begrenzen. */
export function archiviereLaufbericht(outFile, gesamt, optionen = {}) {
  if (!gesamt || gesamt.abgeschlossen !== true) {
    return { archiviert: false, datei: null, aktivEntfernt: false, grund: "ziel-nicht-erreicht" };
  }
  const archivDir = optionen.archivDir || path.join(path.dirname(outFile), "archiv");
  fs.mkdirSync(archivDir, { recursive: true });
  const stamp = String(gesamt.zuletztAktualisiert || new Date().toISOString()).replace(/[^0-9A-Za-z-]/g, "-");
  let datei = path.join(archivDir, `burner-laeufe-${stamp}.json`);
  let nr = 2;
  while (fs.existsSync(datei)) {
    datei = path.join(archivDir, `burner-laeufe-${stamp}-${nr}.json`);
    nr += 1;
  }
  const relativerPfad = relativerArchivPfad(datei, optionen.basisDir || process.cwd());
  const laufDauerS = optionen.laufDauerS !== null && optionen.laufDauerS !== undefined && Number.isFinite(Number(optionen.laufDauerS))
    ? Number(optionen.laufDauerS)
    : laufDauerAusBericht(gesamt);
  const meldung = abschlussMeldungErweitert(gesamt.abschlussMeldung, laufDauerS, relativerPfad);
  const inhalt = { ...gesamt, abschlussMeldung: meldung, laufDauerS, archivPfad: relativerPfad };
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(inhalt, null, 2));
  fs.renameSync(tmp, datei);
  let aktivEntfernt = false;
  if (fs.existsSync(outFile)) {
    fs.rmSync(outFile, { force: true });
    aktivEntfernt = true;
  }
  const maxDateien = Math.max(1, Math.floor(Number(optionen.maxArchivDateien) || ARCHIV_MAX_DATEIEN));
  const entfernt = [];
  try {
    const vorhanden = fs
      .readdirSync(archivDir)
      .filter((n) => /^burner-laeufe-.*\.json$/.test(n))
      .map((n) => {
        const voll = path.join(archivDir, n);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(voll).mtimeMs;
        } catch {
          mtimeMs = 0;
        }
        return { voll, name: n, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
    for (const alt of vorhanden.slice(maxDateien)) {
      try {
        fs.rmSync(alt.voll, { force: true });
        entfernt.push(alt.voll);
      } catch {
        // Einzelne Datei bleibt liegen; naechster Lauf raeumt weiter auf.
      }
    }
  } catch {
    // Aufraeumen ist Zusatz; der Bericht ist geschrieben.
  }
  const bestand = (() => {
    try {
      return fs.readdirSync(archivDir).filter((n) => /^burner-laeufe-.*\.json$/.test(n)).length;
    } catch {
      return null;
    }
  })();
  const rotation = {
    maxDateien,
    bestand,
    entferntAnzahl: entfernt.length,
    entfernt: entfernt.map((voll) => path.basename(voll)).sort(),
  };
  // W39 P5: Rotationsbilanz zusaetzlich im eigenen Archivbericht ablegen.
  const inhaltMitRotation = { ...inhalt, rotation };
  try {
    const tmp2 = `${datei}.tmp-${process.pid}`;
    fs.writeFileSync(tmp2, JSON.stringify(inhaltMitRotation, null, 2));
    fs.renameSync(tmp2, datei);
  } catch {
    // Die Bilanz in uebersicht.json bleibt auch ohne Nachtrag im Archiv erhalten.
  }
  const rotationTrend = rotationBilanzTrend(archivDir, 10);
  return {
    archiviert: true,
    datei,
    relativerPfad,
    meldung,
    laufDauerS,
    entfernt,
    entferntNamen: rotation.entfernt,
    maxDateien,
    bestand,
    rotation,
    rotationTrend,
    aktivEntfernt,
    grund: "ziel-erreicht",
    zeit: new Date().toISOString(),
  };
}

/** W39 P5: Rotationsbilanz der letzten zehn archivierten Laeufe trenden. */
export function rotationBilanzTrend(archivDir, maxLaeufe = 10) {
  const grenze = Math.max(1, Math.floor(Number(maxLaeufe) || 10));
  let dateien = [];
  try {
    dateien = fs
      .readdirSync(archivDir)
      .filter((n) => /^burner-laeufe-.*\.json$/.test(n))
      .map((name) => {
        const voll = path.join(archivDir, name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(voll).mtimeMs;
        } catch {
          mtimeMs = 0;
        }
        return { voll, name, mtimeMs };
      })
      .sort((a, b) => a.mtimeMs - b.mtimeMs || a.name.localeCompare(b.name));
  } catch {
    dateien = [];
  }
  const bilanz = [];
  for (const d of dateien) {
    let bericht;
    try {
      bericht = JSON.parse(fs.readFileSync(d.voll, "utf8"));
    } catch {
      continue;
    }
    if (!bericht?.rotation || typeof bericht.rotation !== "object") continue;
    const laeufe = Array.isArray(bericht.laeufe) ? bericht.laeufe : [];
    const erster = [...laeufe].reverse().find((l) => l && (Number.isFinite(Number(l.zeitlimitMs)) || l.zeitlimitQuelle)) ?? laeufe[0] ?? null;
    const rotation = bericht.rotation;
    bilanz.push({
      datei: d.name,
      bestand: Number.isFinite(Number(rotation.bestand)) ? Number(rotation.bestand) : null,
      maxDateien: Number.isFinite(Number(rotation.maxDateien)) ? Number(rotation.maxDateien) : ARCHIV_MAX_DATEIEN,
      entferntAnzahl: Number.isFinite(Number(rotation.entferntAnzahl))
        ? Number(rotation.entferntAnzahl)
        : (Array.isArray(rotation.entfernt) ? rotation.entfernt.length : 0),
      zeitlimitMs: Number.isFinite(Number(erster?.zeitlimitMs)) ? Number(erster.zeitlimitMs) : null,
      zeitlimitQuelle: erster?.zeitlimitQuelle ?? null,
      zeit: bericht.zuletztAktualisiert ?? bericht.erstellt ?? null,
    });
  }
  const letzte = bilanz.slice(-grenze);
  const entferntWerte = letzte.map((b) => b.entferntAnzahl);
  const summe = entferntWerte.reduce((a, b) => a + b, 0);
  const aenderung = entferntWerte.length >= 2
    ? entferntWerte[entferntWerte.length - 1] - entferntWerte[entferntWerte.length - 2]
    : null;
  const trend = aenderung === null ? "zu-wenig-daten" : aenderung > 0 ? "steigend" : aenderung < 0 ? "fallend" : "gleich";
  const letzter = letzte.at(-1) ?? null;
  return {
    maxLaeufe: grenze,
    maxDateien: letzter?.maxDateien ?? ARCHIV_MAX_DATEIEN,
    laeufe: letzte.length,
    bilanz: letzte,
    bestandAktuell: letzter?.bestand ?? null,
    entferntSumme: summe,
    entferntMittel: letzte.length > 0 ? Math.round((summe / letzte.length) * 100) / 100 : 0,
    entferntMax: entferntWerte.length > 0 ? Math.max(...entferntWerte) : 0,
    trend,
    trendAenderung: aenderung,
    zeitlimitMs: letzter?.zeitlimitMs ?? null,
    zeitlimitQuelle: letzter?.zeitlimitQuelle ?? null,
  };
}

/** W35 P5: Fuer die Fortsetzung zuerst aktive Datei, sonst den neuesten archivierten Bericht nutzen. */
export function findeLaufberichtFuerFortsetzung(outFile) {
  const lese = (datei) => {
    try {
      const bericht = JSON.parse(fs.readFileSync(datei, "utf8"));
      return bericht && typeof bericht === "object" && !Array.isArray(bericht) ? bericht : null;
    } catch {
      return null;
    }
  };
  if (fs.existsSync(outFile)) {
    const bericht = lese(outFile);
    if (bericht) return { datei: outFile, quelle: "aktiv", bericht };
  }
  const archivDir = path.join(path.dirname(outFile), "archiv");
  if (!fs.existsSync(archivDir)) return null;
  let dateien = [];
  try {
    dateien = fs
      .readdirSync(archivDir)
      .filter((n) => /^burner-laeufe-.*\.json$/.test(n))
      .map((n) => {
        const datei = path.join(archivDir, n);
        return { datei, mtimeMs: fs.statSync(datei).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs || b.datei.localeCompare(a.datei));
  } catch {
    dateien = [];
  }
  for (const d of dateien) {
    const bericht = lese(d.datei);
    if (bericht) return { datei: d.datei, quelle: "archiv", bericht };
  }
  return null;
}

/** W35 P5: Abschlussmeldung des Wrappers in uebersicht.json sichtbar machen. */
export function aktualisiereUebersichtAbschluss(uebersichtDatei, gesamt, archiv = null) {
  let uebersicht = {};
  try {
    const roh = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
    if (roh && typeof roh === "object" && !Array.isArray(roh)) uebersicht = roh;
  } catch {
    uebersicht = {};
  }
  uebersicht.abschluss = {
    abgeschlossen: gesamt?.abgeschlossen === true,
    meldung: gesamt?.abschlussMeldung ?? "",
    gewaehlt: gesamt?.gewaehlt ?? null,
    gueltige: Array.isArray(gesamt?.gueltige) ? gesamt.gueltige.length : 0,
    ziel: Math.max(1, Number(gesamt?.gueltigeZiel) || 1),
    laufDauerS: gesamt?.laufDauerS !== null && gesamt?.laufDauerS !== undefined && Number.isFinite(Number(gesamt.laufDauerS))
      ? Number(gesamt.laufDauerS)
      : null,
    zeit: new Date().toISOString(),
    archiviert: Boolean(archiv?.archiviert),
    archivDatei: archiv?.archiviert ? (archiv?.datei ?? null) : null,
    archivPfad: archiv?.archiviert ? (archiv?.relativerPfad ?? null) : null,
    // W38 P5: Rotationsbilanz direkt in uebersicht.json ausweisen.
    rotation: archiv?.archiviert
      ? {
          maxDateien: archiv?.maxDateien ?? ARCHIV_MAX_DATEIEN,
          bestand: archiv?.bestand ?? null,
          entferntAnzahl: Array.isArray(archiv?.entferntNamen)
            ? archiv.entferntNamen.length
            : (Array.isArray(archiv?.entfernt) ? archiv.entfernt.length : 0),
          entfernt: Array.isArray(archiv?.entferntNamen)
            ? archiv.entferntNamen
            : (Array.isArray(archiv?.entfernt) ? archiv.entfernt.map((p) => path.basename(String(p))) : []),
        }
      : null,
    // W39 P5: Rotationsbilanz der letzten zehn Laeufe mit Trend.
    rotationTrend: archiv?.archiviert
      ? (archiv?.rotationTrend ?? rotationBilanzTrend(path.join(path.dirname(uebersichtDatei), "archiv"), 10))
      : null,
    // W40 P1: Zeitlimit-Trend (Median, 90%-Perzentil) der letzten zehn Laufdauern.
    zeitlimitTrend: gesamt?.zeitlimitTrend ?? null,
    // W41 P5: Retry-Diagnose des gewaehlten Laufs im Wrapperbericht.
    navigationsRetries: (() => {
      const laeufe = Array.isArray(gesamt?.laeufe) ? gesamt.laeufe : [];
      const gewaehlt = laeufe.find((l) => l?.lauf === gesamt?.gewaehlt) ?? null;
      return Array.isArray(gewaehlt?.navigationsRetries) ? gewaehlt.navigationsRetries : [];
    })(),
  };
  fs.mkdirSync(path.dirname(uebersichtDatei), { recursive: true });
  const tmp = `${uebersichtDatei}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(uebersicht, null, 2));
  fs.renameSync(tmp, uebersichtDatei);
  return { ok: true, datei: uebersichtDatei, abschluss: uebersicht.abschluss };
}

/** W35 P5: Letzten Abschluss (aktiv oder Archiv) fuer den Wellenbericht lesen. */
export function leseLetztenAbschluss(outFile) {
  const quelle = findeLaufberichtFuerFortsetzung(outFile);
  if (!quelle) return null;
  const b = quelle.bericht;
  return {
    abgeschlossen: b.abgeschlossen === true,
    meldung: b.abschlussMeldung ?? "",
    gewaehlt: b.gewaehlt ?? null,
    gueltige: Array.isArray(b.gueltige) ? b.gueltige.length : 0,
    ziel: Math.max(1, Number(b.gueltigeZiel) || 1),
    zeit: b.zuletztAktualisiert ?? b.erstellt ?? null,
    quelle: quelle.quelle,
    datei: quelle.datei,
    archivDatei: quelle.quelle === "archiv" ? quelle.datei : null,
    archivPfad: b.archivPfad ?? null,
    laufDauerS: Number.isFinite(Number(b.laufDauerS)) ? Number(b.laufDauerS) : null,
    zeitlimitTrend: b.zeitlimitTrend ?? null,
    ...(() => {
      const laeufe = Array.isArray(b.laeufe) ? b.laeufe : [];
      const gewaehlt = laeufe.find((l) => l?.lauf === b.gewaehlt) ?? null;
      return Array.isArray(gewaehlt?.navigationsRetries) && gewaehlt.navigationsRetries.length > 0
        ? { navigationsRetries: gewaehlt.navigationsRetries }
        : {};
    })(),
  };
}

/** W34 P2: Klare Abschlussmeldung fuer --fortsetzen; startet nicht doppelt. */
export function fortsetzungsStatus(plan) {
  const abgeschlossen = Boolean(plan?.abgeschlossen);
  const anzahl = Array.isArray(plan?.gueltige) ? plan.gueltige.length : 0;
  const ziel = Math.max(1, Number(plan?.gueltigeZiel) || anzahl || 1);
  const naechsterLauf = plan?.naechsterLauf ?? null;
  const meldung = abgeschlossen
    ? `Fortsetzen: Ziel bereits erreicht (${anzahl}/${ziel} gueltige Laeufe, gewaehlt Lauf ${plan?.gewaehlt ?? "-"}); kein neuer Lauf gestartet.`
    : `Fortsetzen: ${plan?.laeufe?.length ?? 0} Versuche uebernommen, naechster Lauf ${naechsterLauf}, bereits gueltig ${anzahl}/${ziel}.`;
  return { abgeschlossen, startet: !abgeschlossen, naechsterLauf, meldung };
}
