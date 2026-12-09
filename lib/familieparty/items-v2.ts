export type FamilyItemId =
  | "wurfglueck"
  | "doppelwurf"
  | "chaoswuerfel"
  | "rueckenwind"
  | "weiche"
  | "nachtarmband"
  | "schild"
  | "tausch"
  | "diebeshandschuh"
  | "aussetzer";

export type FamilyItemKind = "movement" | "chaos" | "defense" | "social" | "skip";
export type FamilyItemTiming = "beforeRoll" | "atJunction" | "onLoss" | "beforeMinigame";

export interface FamilyItem {
  id: FamilyItemId;
  name: string;
  price: number;
  kind: FamilyItemKind;
  timing: FamilyItemTiming;
  description: string;
}

export const FAMILY_ITEMS: readonly FamilyItem[] = [
  {
    id: "wurfglueck",
    name: "Wurfglück",
    price: 5,
    kind: "movement",
    timing: "beforeRoll",
    description: "+1 auf den nächsten Wurf, maximal 7.",
  },
  {
    id: "doppelwurf",
    name: "Doppelwurf",
    price: 10,
    kind: "movement",
    timing: "beforeRoll",
    description: "Zweimal würfeln und das bessere Ergebnis wählen.",
  },
  {
    id: "chaoswuerfel",
    name: "Chaoswürfel",
    price: 5,
    kind: "chaos",
    timing: "beforeRoll",
    description: "Würfel mit 1–10 statt 1–6.",
  },
  {
    id: "rueckenwind",
    name: "Rückenwind",
    price: 5,
    kind: "movement",
    timing: "beforeRoll",
    description: "+2 Felder nach dem nächsten Wurf.",
  },
  {
    id: "weiche",
    name: "Weiche",
    price: 10,
    kind: "movement",
    timing: "atJunction",
    description: "Ein Shortcut kostet einmal keine Taler.",
  },
  {
    id: "nachtarmband",
    name: "Nachtarmband",
    price: 5,
    kind: "defense",
    timing: "onLoss",
    description: "Ein Nachtfeld verursacht einmal keinen Talerverlust.",
  },
  {
    id: "schild",
    name: "Schild",
    price: 5,
    kind: "defense",
    timing: "onLoss",
    description: "Einen Feld- oder Minispielverlust einmal abwehren.",
  },
  {
    id: "tausch",
    name: "Tausch",
    price: 15,
    kind: "social",
    timing: "beforeRoll",
    description: "Position mit einer Person vor dir tauschen; der Zug endet.",
  },
  {
    id: "diebeshandschuh",
    name: "Diebeshandschuh",
    price: 10,
    kind: "social",
    timing: "beforeRoll",
    description: "3 Taler von einer anderen Person stehlen.",
  },
  {
    id: "aussetzer",
    name: "Aussetzer",
    price: 10,
    kind: "skip",
    timing: "beforeMinigame",
    description: "Ein normales Minispiel überspringen, ohne Belohnung und Verlust.",
  },
];

export const FAMILY_ITEM_IDS: readonly FamilyItemId[] = FAMILY_ITEMS.map((item) => item.id);

export function familyItem(id: string): FamilyItem | null {
  return FAMILY_ITEMS.find((item) => item.id === id) ?? null;
}

export function familyItemName(id: string): string {
  return familyItem(id)?.name ?? "Unbekannter Gegenstand";
}

export function familyItemPrice(id: string): number {
  return familyItem(id)?.price ?? 0;
}

export const FAMILY_SHOP_CARDS = 3;

/** Drei verschiedene Karten; der Zufall ist injizierbar und damit testbar. */
export function familyShopOffer(
  random: () => number = Math.random,
  count = FAMILY_SHOP_CARDS,
): FamilyItemId[] {
  if (count < 1 || count > FAMILY_ITEMS.length) {
    throw new Error(`Shop-Kartenzahl muss zwischen 1 und ${FAMILY_ITEMS.length} liegen.`);
  }
  const pool: FamilyItemId[] = [...FAMILY_ITEM_IDS];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  return pool.slice(0, count);
}
