/**
 * Die Zug-Sequenz als reine Zeitrechnung.
 *
 * Der Server liefert Wurf, Weg und Feldwirkung in einem Schritt. Er hält die
 * sichtbare Folge aber selbst: `turnEndsAt` kommt aus derselben Rechnung wie
 * diese Datei. TV und Handy spielen nur ab, was der Server freigegeben hat.
 *
 * Diese Datei enthält nur Zahlen und Frames – kein DOM, damit die Folge
 * testbar bleibt.
 */

/** Normal: Würfel rollt, dann steht die Zahl. */
export const ZUG_WURF_MS = 800;
/** Flott: der Würfel steht fast sofort. */
export const ZUG_WURF_FLOTT_MS = 300;
/** Normal: ein Feld Schritt. */
export const ZUG_SCHRITT_MS = 220;
/** Flott: ein Feld Schritt. */
export const ZUG_SCHRITT_FLOTT_MS = 80;
/** Zählwerk nach dem letzten Schritt. */
export const ZUG_ZAHLUNG_MS = 500;
export const ZUG_ZAHLUNG_FLOTT_MS = 150;
/** Feldwirkung: mindestens 2 s, höchstens 3 s, mit der Feldzahl langsamer. */
export const ZUG_FELD_MIN_MS = 2_000;
export const ZUG_FELD_MAX_MS = 3_000;
export const ZUG_FELD_PRO_SCHRITT_MS = 150;
/** Flott: kurzer Feldreiz, damit eine Partie nicht aus Warten besteht. */
export const ZUG_FELD_FLOTT_MS = 500;
/** Ankunft an einer Gabelung: kein Feldreiz, nur das Anhalten. */
export const ZUG_ANKUNFT_MS = 300;
/** Flott: Ankunft an einer Gabelung. */
export const ZUG_ANKUNFT_FLOTT_MS = 150;

export type ZugTempo = "normal" | "flott";

export interface ZugTakt {
  wurfMs: number;
  schrittMs: number;
  zahlungMs: number;
  feldMs: number;
}

/** Alle Zeiten eines Tempos an einer Stelle; Server und Client lesen sie hier. */
export function zugTakt(tempo: ZugTempo = "normal"): ZugTakt {
  if (tempo === "flott") {
    return {
      wurfMs: ZUG_WURF_FLOTT_MS,
      schrittMs: ZUG_SCHRITT_FLOTT_MS,
      zahlungMs: ZUG_ZAHLUNG_FLOTT_MS,
      feldMs: ZUG_FELD_FLOTT_MS,
    };
  }
  return {
    wurfMs: ZUG_WURF_MS,
    schrittMs: ZUG_SCHRITT_MS,
    zahlungMs: ZUG_ZAHLUNG_MS,
    feldMs: ZUG_FELD_MIN_MS,
  };
}

/** Feldreiz eines Zuges: 2–3 s, abhängig von der Feldzahl. */
export function zugFeldMs(schritte: number, tempo: ZugTempo = "normal"): number {
  if (tempo === "flott") return ZUG_FELD_FLOTT_MS;
  const ms = ZUG_FELD_MIN_MS + Math.max(0, schritte - 1) * ZUG_FELD_PRO_SCHRITT_MS;
  return Math.min(ZUG_FELD_MAX_MS, Math.max(ZUG_FELD_MIN_MS, ms));
}

/** Dauer bis zum Anhalten an einer Gabelung. */
export function zugAnkunftMs(schritte: number, tempo: ZugTempo = "normal"): number {
  const takt = zugTakt(tempo);
  return takt.wurfMs + Math.max(0, schritte) * takt.schrittMs +
    (tempo === "flott" ? ZUG_ANKUNFT_FLOTT_MS : ZUG_ANKUNFT_MS);
}

export interface ZugEingabe {
  playerId: string;
  die: number | null;
  from: number;
  path: readonly number[];
}

export interface ZugSequenz extends ZugEingabe {
  key: string;
  tempo: ZugTempo;
  path: number[];
  schritte: number;
  wurfEnde: number;
  laufEnde: number;
  zahlungEnde: number;
  /** Sichtbarer Feldreiz nach dem Zählwerk. */
  feldMs: number;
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

export function baueZugSequenz(
  input: ZugEingabe | null,
  tempo: ZugTempo = "normal",
): ZugSequenz | null {
  if (!input) return null;
  const key = zugKey(input);
  if (!key) return null;
  const takt = zugTakt(tempo);
  const path = [...input.path];
  const schritte = path.length;
  const wurfEnde = takt.wurfMs;
  const laufEnde = wurfEnde + schritte * takt.schrittMs;
  const zahlungEnde = laufEnde + takt.zahlungMs;
  const feldMs = zugFeldMs(schritte, tempo);
  return {
    ...input,
    key,
    tempo,
    path,
    schritte,
    wurfEnde,
    laufEnde,
    zahlungEnde,
    feldMs,
    dauerMs: zahlungEnde + feldMs,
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
    const schritt = Math.min(seq.schritte, Math.floor((time - seq.wurfEnde) / zugTakt(seq.tempo).schrittMs));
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
