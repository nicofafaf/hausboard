/**
 * Ein französisches Blatt mit deutschen Namen: „Herz Sieben", „Pik Ass".
 * Reine Daten und reine Funktionen – kein Zufall aus der Umgebung, kein Netz.
 */

export const SUITS = ["herz", "karo", "pik", "kreuz"] as const;
export type Suit = (typeof SUITS)[number];

/** Ass hoch, Zwei niedrig – die Reihenfolge der Bilder. */
export const RANKS = [
  "ass",
  "koenig",
  "dame",
  "bube",
  "zehn",
  "neun",
  "acht",
  "sieben",
  "sechs",
  "fuenf",
  "vier",
  "drei",
  "zwei",
] as const;
export type Rank = (typeof RANKS)[number];

export interface Card {
  /** Eindeutig im Blatt: „herz-sieben". */
  id: string;
  suit: Suit;
  rank: Rank;
}

export const SUIT_LABEL: Record<Suit, string> = {
  herz: "Herz",
  karo: "Karo",
  pik: "Pik",
  kreuz: "Kreuz",
};

export const SUIT_GLYPH: Record<Suit, string> = {
  herz: "♥",
  karo: "♦",
  pik: "♠",
  kreuz: "♣",
};

export const RANK_LABEL: Record<Rank, string> = {
  ass: "Ass",
  koenig: "König",
  dame: "Dame",
  bube: "Bube",
  zehn: "Zehn",
  neun: "Neun",
  acht: "Acht",
  sieben: "Sieben",
  sechs: "Sechs",
  fuenf: "Fünf",
  vier: "Vier",
  drei: "Drei",
  zwei: "Zwei",
};

export const RANK_SHORT: Record<Rank, string> = {
  ass: "A",
  koenig: "K",
  dame: "D",
  bube: "B",
  zehn: "10",
  neun: "9",
  acht: "8",
  sieben: "7",
  sechs: "6",
  fuenf: "5",
  vier: "4",
  drei: "3",
  zwei: "2",
};

export const DECK_SIZE = SUITS.length * RANKS.length;

export function cardId(suit: Suit, rank: Rank): string {
  return `${suit}-${rank}`;
}

/** „Herz Sieben" – das Label fürs Auge und für Screenreader. */
export function cardLabel(card: Card): string {
  return `${SUIT_LABEL[card.suit]} ${RANK_LABEL[card.rank]}`;
}

export function isRed(card: Card): boolean {
  return card.suit === "herz" || card.suit === "karo";
}

/** 52 Karten, feste Reihenfolge – Mischen ist ein eigener Schritt. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: cardId(suit, rank), suit, rank });
    }
  }
  return deck;
}

/** FNV-1a über den Seed: gleiche Zeichenfolge, gleiche Zahl. */
export function seedHash(seed: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Mulberry32: klein, schnell, reproduzierbar – der Würfel des Tisches. */
export function seededRandom(seed: string): () => number {
  let state = seedHash(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministisch mischen: derselbe Seed ergibt dieselbe Reihenfolge.
 * Das Original bleibt unangetastet.
 */
export function shuffle(cards: readonly Card[], seed: string): Card[] {
  const random = seededRandom(seed);
  const shuffled = cards.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const temporary = shuffled[index];
    shuffled[index] = shuffled[swap];
    shuffled[swap] = temporary;
  }
  return shuffled;
}

/** Vollständiges, gemischtes Blatt für einen Tisch. */
export function shuffledDeck(seed: string): Card[] {
  return shuffle(buildDeck(), seed);
}

export function sameCard(a: Card, b: Card): boolean {
  return a.id === b.id;
}

/** Sortierung fürs Auge: nach Farbe, dann nach Rang. */
export function sortHand(cards: readonly Card[]): Card[] {
  return cards.slice().sort((a, b) => {
    const suit = SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
    if (suit !== 0) return suit;
    return RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank);
  });
}
