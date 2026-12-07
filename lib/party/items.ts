/** Gegenstände im Shop: höchstens zwei pro Person, Chips ohne Geldwert. */
export interface Item {
  id: string;
  name: string;
  price: number;
  text: string;
}

export const MAX_ITEMS = 2;

export const ITEMS: Item[] = [
  { id: "schluessel", name: "Schleusenschlüssel", price: 30, text: "Einmal die Schleuse überspringen." },
  { id: "karte", name: "Weinkarten-Karte", price: 25, text: "Zeigt die Abkürzung durch die Reben." },
  { id: "laterne", name: "Taschenlaterne", price: 15, text: "Im alten Keller sieht man mehr." },
  { id: "fahrkarte", name: "Fahrkarte", price: 20, text: "Einmal fünf Felder mit dem Bus." },
  { id: "korken", name: "Glückskorken", price: 10, text: "Kleiner Bonus bei der nächsten Falle." },
  { id: "postkarte", name: "Postkarte", price: 5, text: "Nur zum Anschauen – und zum Angeben." },
];

export function itemById(id: string): Item | null {
  return ITEMS.find((item) => item.id === id) ?? null;
}
