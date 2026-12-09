/**
 * Die Zug-Sequenz als reine Zeitrechnung.
 *
 * Der Server liefert Wurf, Weg und Feldwirkung in einem Schritt. Der TV spielt
 * daraus eine sichtbare Folge: Würfel, Feld für Feld, Zählwerk, Feldwirkung.
 * Diese Datei enthält nur Zahlen und Frames – kein DOM, damit die Folge
 * testbar bleibt.
 */

/** Würfel rollt, dann steht die Zahl. */
export const ZUG_WURF_MS = 800;
/** Ein Feld Schritt. */
export const ZUG_SCHRITT_MS = 180;
/** Zählwerk nach dem letzten Schritt. */
export const ZUG_ZAHLUNG_MS = 500;
/** Feldwirkung (Karte, Schlüssel, Nacht). */
export const ZUG_FELD_MS = 900;
export const ZUG_MIN_MS = 2_000;
export const ZUG_MAX_MS = 3_000;

export interface ZugEingabe {
  playerId: string;
  die: number | null;
  from: number;
  path: readonly number[];
}

export interface ZugSequenz extends ZugEingabe {
  key: string;
  path: number[];
  schritte: number;
  wurfEnde: number;
  laufEnde: number;
  zahlungEnde: number;
  dauerMs: number;
}

export type ZugPhase = "wurf" | "lauf" | "zahlung" | "feld" | "fertig";

export interface ZugFrame {
  phase: ZugPhase;
  /** Feldindex, auf dem die Figur gerade steht. */
  position: number;
  /** Gewürfelte Zahl; während des Wurfs tickt sie. */
  die: number | null;
  /** 0 bis schritte; wie viele Felder schon gelaufen sind. */
  schritt: number;
  /** 0 bis 1 über die ganze Folge. */
  fortschritt: number;
}

/** Eindeutiger Schlüssel eines Zuges; ändert sich nur bei einem neuen Zug. */
export function zugKey(input: ZugEingabe): string | null {
  if (input.die === null && input.path.length === 0) return null;
  return `${input.playerId}:${input.die ?? 0}:${input.from}:${input.path.join(".")}`;
}

export function baueZugSequenz(input: ZugEingabe | null): ZugSequenz | null {
  if (!input) return null;
  const key = zugKey(input);
  if (!key) return null;
  const path = [...input.path];
  const schritte = path.length;
  const wurfEnde = ZUG_WURF_MS;
  const laufEnde = wurfEnde + schritte * ZUG_SCHRITT_MS;
  const zahlungEnde = laufEnde + ZUG_ZAHLUNG_MS;
  const roh = zahlungEnde + ZUG_FELD_MS;
  const dauerMs = Math.min(ZUG_MAX_MS, Math.max(ZUG_MIN_MS, roh));
  return {
    ...input,
    path,
    key,
    schritte,
    wurfEnde,
    laufEnde,
    zahlungEnde,
    dauerMs,
  };
}

/** Deterministischer Würfel-Tick, damit der TV nicht flackert. */
function tickWert(ms: number, seed: number): number {
  const runde = Math.floor(ms / 70);
  return 1 + ((runde * 5 + seed) % 6);
}

function seedAus(key: string): number {
  let value = 0;
  for (let index = 0; index < key.length; index += 1) {
    value = (value * 31 + key.charCodeAt(index)) % 997;
  }
  return value;
}

export function zugFrame(seq: ZugSequenz, ms: number): ZugFrame {
  const time = Math.max(0, Math.min(seq.dauerMs, ms));
  const fortschritt = seq.dauerMs === 0 ? 1 : time / seq.dauerMs;
  if (time < seq.wurfEnde) {
    return {
      phase: "wurf",
      position: seq.from,
      die: tickWert(time, seedAus(seq.key)),
      schritt: 0,
      fortschritt,
    };
  }
  if (time < seq.laufEnde) {
    const schritt = Math.min(seq.schritte, Math.floor((time - seq.wurfEnde) / ZUG_SCHRITT_MS));
    return {
      phase: "lauf",
      position: schritt > 0 ? (seq.path[schritt - 1] ?? seq.from) : seq.from,
      die: seq.die,
      schritt,
      fortschritt,
    };
  }
  const letzte = seq.path[seq.path.length - 1] ?? seq.from;
  if (time < seq.zahlungEnde) {
    return {
      phase: "zahlung",
      position: letzte,
      die: seq.die,
      schritt: seq.schritte,
      fortschritt,
    };
  }
  if (time < seq.dauerMs) {
    return {
      phase: "feld",
      position: letzte,
      die: seq.die,
      schritt: seq.schritte,
      fortschritt,
    };
  }
  return {
    phase: "fertig",
    position: letzte,
    die: seq.die,
    schritt: seq.schritte,
    fortschritt: 1,
  };
}

/** Zählwerk: von start auf start+delta, anteil 0 bis 1. */
export function zaehlwert(start: number, delta: number, anteil: number): number {
  const t = Math.max(0, Math.min(1, anteil));
  return Math.round(start + delta * t);
}

/** Anteil des Zählwerks zwischen letztem Schritt und Ende der Zahlung. */
export function zahlungsAnteil(seq: ZugSequenz, ms: number): number {
  if (ms <= seq.laufEnde) return 0;
  if (seq.zahlungEnde <= seq.laufEnde) return 1;
  return Math.min(1, (ms - seq.laufEnde) / (seq.zahlungEnde - seq.laufEnde));
}
