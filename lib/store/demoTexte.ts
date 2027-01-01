/**
 * W8 P2: Texte und Daten-Übersetzungen für den Demo-Raum.
 * Getrennt vom übrigen Wörterbuch, damit der Demo-Raum Deutsch und Englisch
 * vollständig zeigt (Fotos, Kosten, Aufgaben, Einkauf).
 */
import type { Sprache } from "@/lib/i18n/texte";

export const DEMO_TEXTE: Record<Sprache, Record<string, string>> = {
  de: {
    fotosTitel: "Fotos",
    fotosLead: "Ein Foto je Person.",
    kostenTitel: "Kosten im Monat",
    kostenSumme: "Gesamt",
    kostenHinweis: "Beispielbeträge, nichts wird gespeichert.",
    datenschutz: "Datenschutz",
    von: "von",
    aufgabeBad: "Bad wischen",
    aufgabeKueche: "Küche aufräumen",
    aufgabeMuell: "Müll rausbringen",
    aufgabeWaesche: "Waschmaschine leeren",
    aufgabeBett: "Bett neu beziehen",
    raumBad: "Bad UG",
    raumKueche: "Küche",
    raumFlur: "Flur",
    raumWaschkueche: "Waschküche",
    raumSchlafzimmer: "Schlafzimmer",
    einkaufMilch: "Milch",
    einkaufBrot: "Brot",
    einkaufTomaten: "Tomaten",
    einkaufSpuelmittel: "Spülmittel",
    fotoTitel1: "Küche",
    fotoTitel2: "Wohnen",
    fotoTitel3: "Haustür",
    fotoAlt1: "Abendessen auf dem Küchentisch",
    fotoAlt2: "Ruhige Fensterfront am Abend",
    fotoAlt3: "Haustür im Abendlicht",
    kostenWasser: "Wasser",
    kostenStrom: "Strom",
    kostenEinkauf: "Einkauf",
  },
  en: {
    fotosTitel: "Photos",
    fotosLead: "One photo per person.",
    kostenTitel: "Monthly costs",
    kostenSumme: "Total",
    kostenHinweis: "Example amounts, nothing is saved.",
    datenschutz: "Privacy",
    von: "of",
    aufgabeBad: "Wipe the bathroom",
    aufgabeKueche: "Tidy the kitchen",
    aufgabeMuell: "Take out the bins",
    aufgabeWaesche: "Empty the washing machine",
    aufgabeBett: "Change the bed sheets",
    raumBad: "Bathroom UG",
    raumKueche: "Kitchen",
    raumFlur: "Hallway",
    raumWaschkueche: "Laundry room",
    raumSchlafzimmer: "Bedroom",
    einkaufMilch: "Milk",
    einkaufBrot: "Bread",
    einkaufTomaten: "Tomatoes",
    einkaufSpuelmittel: "Washing-up liquid",
    fotoTitel1: "Kitchen",
    fotoTitel2: "Living",
    fotoTitel3: "Front door",
    fotoAlt1: "Dinner on the kitchen table",
    fotoAlt2: "Calm row of windows at dusk",
    fotoAlt3: "Front door in evening light",
    kostenWasser: "Water",
    kostenStrom: "Electricity",
    kostenEinkauf: "Groceries",
  },
};

export function demoTextFuer(sprache: Sprache): (key: string) => string {
  const tabelle = DEMO_TEXTE[sprache] ?? DEMO_TEXTE.de;
  return (key: string) => tabelle[key] ?? DEMO_TEXTE.de[key] ?? key;
}

/** Beispielbeträge als Cent, für beide Sprachen gleich. */
export const DEMO_FOTOS = [
  { id: "nico", person: "Nico", titelKey: "fotoTitel1", src: "/art/keyart/start/essen.jpg", altKey: "fotoAlt1" },
  { id: "selina", person: "Selina", titelKey: "fotoTitel2", src: "/art/keyart/start/tv/raeume.jpg", altKey: "fotoAlt2" },
  { id: "lukas", person: "Lukas", titelKey: "fotoTitel3", src: "/art/keyart/start/heute.jpg", altKey: "fotoAlt3" },
] as const;

export const DEMO_KOSTEN = [
  { id: "wasser", nameKey: "kostenWasser", cent: 2450 },
  { id: "strom", nameKey: "kostenStrom", cent: 6800 },
  { id: "einkauf", nameKey: "kostenEinkauf", cent: 4230 },
] as const;

export const DEMO_KOSTEN_SUMME_CENT = DEMO_KOSTEN.reduce((summe, posten) => summe + posten.cent, 0);

/** Euro-Betrag in deutscher und englischer Schreibweise. */
export function demoEuro(cent: number, sprache: Sprache): string {
  const wert = (cent / 100).toFixed(2).replace(".", ",");
  return sprache === "en" ? `€${wert.replace(",", ".")}` : `${wert} €`;
}
