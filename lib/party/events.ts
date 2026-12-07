/**
 * Ereigniskarten: 30 Stück, zehn davon familienintern.
 * Die internen Karten sind Platzhalter für Nicos Insider-Begriffe.
 */
export type EventKind = "coins" | "move" | "skip" | "item" | "text";

export interface EventCard {
  id: string;
  kind: EventKind;
  /** Münzen (können negativ sein) oder Schritte. */
  amount: number;
  text: string;
  /** Familienintern: Insider-Begriff von Nico, hier nur als Platzhalter. */
  internal: boolean;
}

export const EVENT_CARDS: EventCard[] = [
  { id: "e01", kind: "coins", amount: 15, text: "Flohmarktfund: 15 Münzen.", internal: false },
  { id: "e02", kind: "coins", amount: -10, text: "Parkhaus bezahlt: 10 Münzen weg.", internal: false },
  { id: "e03", kind: "move", amount: 3, text: "Mit dem Rad vorwärts: 3 Felder.", internal: false },
  { id: "e04", kind: "move", amount: -2, text: "Umweg über die Brücke: 2 Felder zurück.", internal: false },
  { id: "e05", kind: "coins", amount: 20, text: "Weinfest-Bonus: 20 Münzen.", internal: false },
  { id: "e06", kind: "skip", amount: 1, text: "An der Schleuse warten: eine Runde aussetzen.", internal: false },
  { id: "e07", kind: "coins", amount: -15, text: "Bußgeld: 15 Münzen.", internal: false },
  { id: "e08", kind: "item", amount: 1, text: "Geschenk vom Kiosk: ein Gegenstand.", internal: false },
  { id: "e09", kind: "move", amount: 5, text: "Sammeltaxi: 5 Felder vor.", internal: false },
  { id: "e10", kind: "coins", amount: 10, text: "Pfandflaschen: 10 Münzen.", internal: false },
  { id: "e11", kind: "coins", amount: -5, text: "Eis für alle: 5 Münzen.", internal: false },
  { id: "e12", kind: "move", amount: -4, text: "Falscher Weg: 4 Felder zurück.", internal: false },
  { id: "e13", kind: "coins", amount: 25, text: "Stadtlauf-Prämie: 25 Münzen.", internal: false },
  { id: "e14", kind: "skip", amount: 1, text: "Kaffee trinken: eine Runde aussetzen.", internal: false },
  { id: "e15", kind: "text", amount: 0, text: "Nichts passiert. Auch mal schön.", internal: false },
  { id: "e16", kind: "coins", amount: 15, text: "Fund im Bus: 15 Münzen.", internal: false },
  { id: "e17", kind: "move", amount: 2, text: "Abkürzung bekannt: 2 Felder vor.", internal: false },
  { id: "e18", kind: "coins", amount: -20, text: "Reifen platt: 20 Münzen.", internal: false },
  { id: "e19", kind: "item", amount: 1, text: "Flohmarkt-Schnäppchen: ein Gegenstand.", internal: false },
  { id: "e20", kind: "coins", amount: 5, text: "Kleingeld gefunden: 5 Münzen.", internal: false },
  { id: "e21", kind: "text", amount: 0, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e22", kind: "coins", amount: 20, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e23", kind: "coins", amount: -20, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e24", kind: "move", amount: 4, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e25", kind: "move", amount: -3, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e26", kind: "skip", amount: 1, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e27", kind: "item", amount: 1, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e28", kind: "text", amount: 0, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e29", kind: "coins", amount: 10, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
  { id: "e30", kind: "text", amount: 0, text: "Nico: Platzhalter für einen Insider-Begriff.", internal: true },
];

export const INTERNAL_EVENT_IDS = EVENT_CARDS.filter((card) => card.internal).map((card) => card.id);

export function eventById(id: string): EventCard | null {
  return EVENT_CARDS.find((card) => card.id === id) ?? null;
}

/** Zieht eine Karte: gleicher Seed und gleicher Zug ergeben dieselbe Karte. */
export function drawEvent(seed: string, round: number, turn: number, random: number): EventCard {
  const pool = EVENT_CARDS;
  const index = Math.floor(random * pool.length) % pool.length;
  const card = pool[(index + round * 7 + turn * 3) % pool.length];
  return card ?? pool[0];
}
