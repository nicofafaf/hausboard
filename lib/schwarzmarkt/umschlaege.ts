/**
 * SCHWARZMARKT – Koffer-Wahrscheinlichkeiten, Schwarze Umschläge und
 * Seitenwetten-Hilfen. Reine Regeln ohne Server-Importe.
 */
import {
  SM_SCHLUCK,
  type SmEinsatz,
  type SmKoffer,
  type SmUmschlagId,
} from "./types";

export interface KofferGewichte {
  GOLD: number;
  NIETE: number;
  SCHARF: number;
}

export interface GewichtKontext {
  runde: number;
  lebende: number;
  lebenGesamt: number;
  minLeben: number;
}

/**
 * GOLD bleibt 50. SCHARF wird gegen zu schnelle Eliminierung gedämpft:
 * erste Runde, letzte Leben und dünne Lebensdecke senken das Gewicht.
 * NIETE nimmt den Rest, damit die Summe immer 100 ist.
 */
export function kofferGewichte(kontext: GewichtKontext): KofferGewichte {
  let scharf = 20;
  if (kontext.runde <= 1) scharf *= 0.55;
  if (kontext.minLeben <= 1) scharf *= 0.4;
  else if (kontext.minLeben === 2) scharf *= 0.75;
  const schnitt = kontext.lebenGesamt / Math.max(1, kontext.lebende);
  if (schnitt <= 1.5) scharf *= 0.7;
  const SCHARF = Math.max(5, Math.round(scharf));
  const GOLD = 50;
  const NIETE = 100 - GOLD - SCHARF;
  return { GOLD, NIETE, SCHARF };
}

export function zieheKoffer(gewichte: KofferGewichte, rng: () => number): SmKoffer {
  const r = rng() * 100;
  if (r < gewichte.GOLD) return "GOLD";
  if (r < gewichte.GOLD + gewichte.NIETE) return "NIETE";
  return "SCHARF";
}

export interface UmschlagDefinition {
  id: SmUmschlagId;
  nummer: number;
  titel: string;
  text: string;
  knapp: string;
}

/** Die acht Schwarzen Umschläge. Jeder wird im Deck genau einmal verwendet. */
export const UMSCHLAEGE: Record<SmUmschlagId, UmschlagDefinition> = {
  LEBEN: {
    id: "LEBEN",
    nummer: 1,
    titel: "Ein Leben dazu",
    text: "+1 Leben. Auch über drei hinaus. Ausgeschiedene bleiben ausgeschieden.",
    knapp: "Ein Leben dazu",
  },
  DOPPELSCHADEN: {
    id: "DOPPELSCHADEN",
    nummer: 2,
    titel: "Doppelter Schaden",
    text: "Dein nächster scharfer Koffer kostet 2 Leben.",
    knapp: "Doppelter Schaden",
  },
  SCHULDENERLASS: {
    id: "SCHULDENERLASS",
    nummer: 3,
    titel: "Schuldenerlass",
    text: "Deine nächste Zahlung (Preis, Wette oder Gebot) ist bis 30.000 € frei.",
    knapp: "Schuldenerlass",
  },
  DOPPELGOLD: {
    id: "DOPPELGOLD",
    nummer: 4,
    titel: "Doppelter Gold-Koffer",
    text: "Dein nächster Gold-Koffer bringt 100.000 € statt 50.000 €.",
    knapp: "Doppelter Gold-Koffer",
  },
  PANZER: {
    id: "PANZER",
    nummer: 5,
    titel: "Panzer",
    text: "Dein nächster scharfer Koffer kostet kein Leben.",
    knapp: "Panzer",
  },
  ZEHNT: {
    id: "ZEHNT",
    nummer: 6,
    titel: "Zehnt",
    text: "Jeder andere zahlt dir 10.000 €, höchstens seinen Kontostand.",
    knapp: "Zehnt",
  },
  GNADE: {
    id: "GNADE",
    nummer: 7,
    titel: "Gnade",
    text: "+25.000 € aus der schwarzen Kasse.",
    knapp: "Gnade",
  },
  KONTER: {
    id: "KONTER",
    nummer: 8,
    titel: "Konter",
    text: "Der nächste Preis, den du als Geber zahlst, halbiert sich.",
    knapp: "Konter",
  },
};

export const UMSCHLAG_REIHENFOLGE: readonly SmUmschlagId[] = [
  "LEBEN",
  "DOPPELSCHADEN",
  "SCHULDENERLASS",
  "DOPPELGOLD",
  "PANZER",
  "ZEHNT",
  "GNADE",
  "KONTER",
];

export function mischeUmschlagDeck(rng: () => number): SmUmschlagId[] {
  const deck = [...UMSCHLAG_REIHENFOLGE];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Schlucke für eine falsche Seitenwette: 1 bis 2 je Einsatz. */
export function einsatzSchluck(einsatz: number): number {
  return SM_SCHLUCK.falscheSeitenwette[einsatz] ?? 1;
}

export function istGueltigerEinsatz(wert: unknown): wert is SmEinsatz {
  return wert === 5_000 || wert === 15_000 || wert === 30_000;
}

export function formatiereGeld(betrag: number): string {
  const negativ = betrag < 0;
  const text = Math.abs(Math.round(betrag))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativ ? "−" : ""}${text} €`;
}
