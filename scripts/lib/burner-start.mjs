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
  const rot = Number(bericht.rot ?? rote.length) || 0;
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
