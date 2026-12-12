/**
 * Die Kartenhand: 30 Karten aus dem Spiel, je einmal im Stapel.
 *
 * Jede Karte hat eine sofort sichtbare Wirkung: Punkte (Taler), ein Feld oder
 * den nächsten Wurf. Alle Karten gehen nur vor dem Wurf und kosten nichts.
 * Die Regeln prüft `logic.ts` serverseitig; Gäste bekommen keine Karten.
 */
import { FP_CARDS, type FamiliePartyCard } from "./design";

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

function wirkungFor(card: FamiliePartyCard, index: number): Pick<
  Handkarte,
  "effect" | "wirkung" | "wert"
> {
  if (card.type === "schluessel") {
    return {
      wirkung: "taler-geben",
      wert: 2,
      effect: "Der Fund bringt dir 2 Taler.",
    };
  }
  if (card.type === "rennen") {
    const wert = index % 2 === 0 ? 1 : 2;
    return {
      wirkung: "schritt",
      wert,
      effect: `Du ziehst beim nächsten Wurf ${wert} ${wert === 1 ? "Feld" : "Felder"} weiter.`,
    };
  }
  if (card.type === "uebung") {
    return {
      wirkung: "taler-geben",
      wert: 2,
      effect: "Die Übung bringt dir 2 Taler.",
    };
  }
  switch (card.id) {
    case "sonder-duell":
      return {
        wirkung: "extra-wurf",
        wert: 1,
        effect: "Du bekommst einen zusätzlichen Wurf.",
      };
    case "sonder-shop":
      return {
        wirkung: "taler-geben",
        wert: 1,
        effect: "Der Shop gibt dir 1 Taler.",
      };
    case "sonder-gabelung":
      return {
        wirkung: "schritt",
        wert: 1,
        effect: "Du ziehst beim nächsten Wurf 1 Feld weiter.",
      };
    case "sonder-finale":
      return {
        wirkung: "schritt",
        wert: 2,
        effect: "Du ziehst beim nächsten Wurf 2 Felder weiter.",
      };
    case "sonder-nacht":
      return {
        wirkung: "position",
        wert: 1,
        effect: "Du gehst 1 Feld vor.",
      };
    default:
      return {
        wirkung: "position",
        wert: 2,
        effect: "Du gehst 2 Felder vor.",
      };
  }
}

export const HANDKARTEN: readonly Handkarte[] = FP_CARDS.map((card, index) => ({
  id: card.id,
  name: card.name,
  ...wirkungFor(card, index),
  ziel: "selbst",
  zeit: "vorwurf",
  kosten: 0,
  maxImSpiel: 1,
}));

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
  if (lage.phase !== "wurf") return "Nur vor dem Wurf.";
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

/** Physischer Stapel: jede der 30 Karten genau einmal. */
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

/** Bild zur Karte; die 30 Spielkarten liegen bereits als 3:4-SVG vor. */
export function handkartenBild(id: string): string {
  return `/assets/familieparty/cards/${id}.svg`;
}
