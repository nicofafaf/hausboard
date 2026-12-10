/**
 * Die 12 Aktionskarten der Kartenhand.
 *
 * Reine Daten: Name, Wirkung, Ziel, Zeitpunkt, Kosten und Höchstzahl. Die
 * Regeln prüft `logic.ts` serverseitig; hier steht nur, was eine Karte ist.
 * Die 30 Minispielkarten in `design.ts` bleiben unverändert.
 */

export type HandkarteZiel = "selbst" | "person" | "alle";
export type HandkarteZeit = "vorwurf" | "nachwurf";
export type HandkarteWirkung =
  | "schritt"
  | "taler-geben"
  | "taler-nehmen"
  | "position"
  | "schutz"
  | "zoll"
  | "extra-wurf";

export interface Handkarte {
  id: string;
  name: string;
  /** Ein Satz für Handy, TV und Bericht. */
  effect: string;
  ziel: HandkarteZiel;
  zeit: HandkarteZeit;
  /** Taler, die das Ausspielen sofort kostet. */
  kosten: number;
  /** So oft darf diese Karte im Spiel höchstens vorkommen. */
  maxImSpiel: number;
  wirkung: HandkarteWirkung;
  /** Zahl zur Wirkung: Felder, Taler oder Würfe. */
  wert: number;
}

export const HANDKARTEN_MAX_HAND = 3;
/** Start: zwei Karten. Nach dem Zug wird auf die volle Hand aufgefüllt. */
export const HANDKARTEN_START_HAND = 2;

export const HANDKARTEN: readonly Handkarte[] = [
  {
    id: "rueckenwind",
    name: "Rückenwind",
    effect: "Du ziehst beim nächsten Wurf 1 Feld weiter.",
    ziel: "selbst",
    zeit: "vorwurf",
    kosten: 2,
    maxImSpiel: 2,
    wirkung: "schritt",
    wert: 1,
  },
  {
    id: "schnellweg",
    name: "Schnellweg",
    effect: "Du ziehst beim nächsten Wurf 2 Felder weiter.",
    ziel: "selbst",
    zeit: "vorwurf",
    kosten: 4,
    maxImSpiel: 1,
    wirkung: "schritt",
    wert: 2,
  },
  {
    id: "umweg",
    name: "Umweg",
    effect: "Du gehst 1 Feld vor, ohne das Feld auszulösen.",
    ziel: "selbst",
    zeit: "nachwurf",
    kosten: 1,
    maxImSpiel: 2,
    wirkung: "position",
    wert: 1,
  },
  {
    id: "diebstahl",
    name: "Diebstahl",
    effect: "Du nimmst einer Person 2 Taler.",
    ziel: "person",
    zeit: "vorwurf",
    kosten: 1,
    maxImSpiel: 2,
    wirkung: "taler-nehmen",
    wert: 2,
  },
  {
    id: "maut",
    name: "Maut",
    effect: "Alle anderen zahlen dir 1 Taler.",
    ziel: "alle",
    zeit: "vorwurf",
    kosten: 2,
    maxImSpiel: 1,
    wirkung: "taler-nehmen",
    wert: 1,
  },
  {
    id: "schild",
    name: "Schutzschild",
    effect: "Ein Diebstahl oder eine Maut kostet dich nichts.",
    ziel: "selbst",
    zeit: "vorwurf",
    kosten: 1,
    maxImSpiel: 2,
    wirkung: "schutz",
    wert: 1,
  },
  {
    id: "tausch",
    name: "Platztausch",
    effect: "Du tauschst die Position mit einer Person.",
    ziel: "person",
    zeit: "vorwurf",
    kosten: 3,
    maxImSpiel: 1,
    wirkung: "position",
    wert: 0,
  },
  {
    id: "schub",
    name: "Schub",
    effect: "Eine Person geht 2 Felder vor.",
    ziel: "person",
    zeit: "vorwurf",
    kosten: 2,
    maxImSpiel: 1,
    wirkung: "position",
    wert: 2,
  },
  {
    id: "rueckstoss",
    name: "Rückstoß",
    effect: "Eine Person geht 2 Felder zurück.",
    ziel: "person",
    zeit: "nachwurf",
    kosten: 2,
    maxImSpiel: 1,
    wirkung: "position",
    wert: -2,
  },
  {
    id: "zollfrei",
    name: "Zollfrei",
    effect: "Die nächste Zollzahlung entfällt für dich.",
    ziel: "selbst",
    zeit: "vorwurf",
    kosten: 2,
    maxImSpiel: 2,
    wirkung: "zoll",
    wert: 0,
  },
  {
    id: "doppelzug",
    name: "Doppelzug",
    effect: "Du bekommst nach dem Feld einen zusätzlichen Wurf.",
    ziel: "selbst",
    zeit: "vorwurf",
    kosten: 3,
    maxImSpiel: 1,
    wirkung: "extra-wurf",
    wert: 1,
  },
  {
    id: "notgroschen",
    name: "Notgroschen",
    effect: "Du bekommst sofort 2 Taler.",
    ziel: "selbst",
    zeit: "nachwurf",
    kosten: 1,
    maxImSpiel: 2,
    wirkung: "taler-geben",
    wert: 2,
  },
] as const;

export interface HandkartenLage {
  myTurn: boolean;
  /** Aktuelle Phase des Raums. */
  phase: string;
  /** Duell oder Minispiel läuft. */
  busy: boolean;
  /** Zoll, Begegnung oder Gabelung blockiert den Zug. */
  blockedReason: string | null;
  coins: number;
  /** Zahl der anderen Personen im Spiel. */
  anderePersonen: number;
}

/** Warum eine Karte gerade nicht geht; `null` heißt spielbar. */
export function handkartenSperrgrund(karte: Handkarte, lage: HandkartenLage): string | null {
  if (!lage.myTurn) return "Du bist nicht am Zug.";
  if (lage.busy) return "Erst die laufende Aktion beenden.";
  if (lage.blockedReason) return lage.blockedReason;
  if (lage.phase !== "wurf" && lage.phase !== "feld") return "Karten gehen nur im Zug.";
  if (karte.zeit === "vorwurf" && lage.phase !== "wurf") return "Nur vor dem Wurf.";
  if (karte.zeit === "nachwurf" && lage.phase !== "feld") return "Nur nach dem Wurf.";
  if (karte.kosten > lage.coins) {
    return `Dir fehlen ${karte.kosten - lage.coins} Taler.`;
  }
  if (karte.ziel === "person" && lage.anderePersonen === 0) {
    return "Keine andere Person im Spiel.";
  }
  return null;
}

const byId = new Map(HANDKARTEN.map((card) => [card.id, card]));

export function handkarte(id: string): Handkarte | null {
  return byId.get(id) ?? null;
}

/** Physischer Stapel: jede Karte so oft, wie `maxImSpiel` erlaubt. */
export function handkartenDeck(): string[] {
  return HANDKARTEN.flatMap((card) => Array.from({ length: card.maxImSpiel }, () => card.id));
}

/** Fester, nachvollziehbarer Mischvorgang; kein `Math.random` im Serverkern. */
export function handkartenMischen(ids: readonly string[], seed: number): string[] {
  const next = [...ids];
  let zustand = Math.abs(Math.trunc(seed)) % 2_147_483_647 || 1;
  for (let index = next.length - 1; index > 0; index -= 1) {
    zustand = (zustand * 48_271) % 2_147_483_647;
    const ziel = zustand % (index + 1);
    [next[index], next[ziel]] = [next[ziel], next[index]];
  }
  return next;
}
