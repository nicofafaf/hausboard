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
  ["erstellt", "string"],
  ["burner", "number"],
  ["startlastGrenze", "number"],
  ["maxWarteS", "number"],
  ["startTrotz", "boolean"],
  ["versuche", "number"],
  ["gueltigeZiel", "number"],
  ["zeitlimitMs", "number"],
  ["rotProbe", "boolean"],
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
  for (const [feld, typ] of LAUFBERICHT_TOP) {
    if (!(feld in roh)) fehler.push(`Pflichtfeld ${feld} fehlt`);
    else if (!typPasst(roh[feld], typ)) fehler.push(`Feld ${feld} hat falschen Typ (${typ})`);
  }
  if (fehler.length > 0) return { ok: false, fehler, bericht: null, kaputteLaeufe: [] };
  const kaputteLaeufe = [];
  const gesehen = new Set();
  const laeufe = [];
  roh.laeufe.forEach((eintrag, index) => {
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
  const roteGueltige = [...new Set([...roh.roteGueltige.filter((n) => typeof n === "number" && gesehen.has(n)), ...rotGueltigeAusEintraegen])].sort((a, b) => a - b);
  const gueltigGesetzt = typeof roh.gewaehlt === "number" && gueltige.includes(roh.gewaehlt);
  const gewaehlt = gueltigGesetzt ? roh.gewaehlt : (gueltige.length > 0 ? gueltige[gueltige.length - 1] : null);
  const bericht = { ...roh, laeufe, gueltige, roteGueltige, gewaehlt };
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
    abgeschlossen: gueltige.length >= ziel && gewaehlt !== null,
  };
}
