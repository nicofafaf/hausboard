/**
 * W8 P1: Sprach-Rest. Namen für Bereiche, Navigation, Räume und
 * Einkaufskategorien auf Deutsch und Englisch. Rein, ohne Server-Import,
 * damit Server- und Client-Komponenten dieselben Tabellen nutzen.
 * Unbekannte Werte bleiben unverändert (Original).
 */
import type { Sprache } from "./texte";

/** Die fünf Bereiche aus lib/shell/areas.ts. */
const BEREICH_EN: Record<string, string> = {
  heute: "Today",
  alltag: "Everyday",
  kueche: "Kitchen",
  spiele: "Games",
  haus: "House",
  mehr: "More",
  tv: "TV",
  essen: "Kitchen",
};

/** Deutsche Bereichsnamen (wie in Bereichen, Tabs und Leisten). */
const BEREICH_DE_EN: Record<string, string> = {
  Heute: "Today",
  Alltag: "Everyday",
  Küche: "Kitchen",
  Spiele: "Games",
  Haus: "House",
  Mehr: "More",
  "TV steuern": "Control TV",
};

/** Navigation, Leisten und Hüllen-Texte. */
const NAV_EN: Record<string, string> = {
  ...BEREICH_DE_EN,
  Zurück: "Back",
  Start: "Start",
  Konsole: "Console",
  Verbinden: "Connect",
  Woche: "Week",
  Verlauf: "History",
  Einkauf: "Shopping",
  Ausgaben: "Costs",
  Müll: "Waste",
  Verwalten: "Manage",
  "Activity-Begriffe": "Activity terms",
  Tage: "Days",
  Kisten: "Boxes",
  "Haus-Info": "Guest info",
  "Haus-Info für Gäste": "Guest house info",
  "Konto und Einstellungen": "Account and settings",
  "Gäste und Personen": "Guests and people",
  Einstellungen: "Settings",
  Datenschutz: "Privacy",
  Demo: "Demo",
  Konto: "Account",
  Bereiche: "Areas",
  "Bereiche links": "Areas on the left",
  "Weitere Bereiche": "More areas",
  "Mehr schließen": "Close more",
  "Mehr öffnen": "Open more",
  "Wischen oder daneben tippen schließt.": "Swipe or tap beside to close.",
  "Wischen oder tippen schließt.": "Swipe or tap to close.",
  "Weitere Bereiche öffnen": "Open more areas",
  "Weitere Bereiche schließen": "Close more areas",
  "Zurück zu Start": "Back to start",
  Seitenwechsel: "Page switch",
  Bühne: "on stage",
};

/** Raum-Namen aus data/tasks.json und lib/shell/areas.ts. */
const RAUM_EN: Record<string, string> = {
  "Bad UG": "Bathroom downstairs",
  "Bad Selina & Nico": "Bathroom Selina & Nico",
  "Bad Lukas": "Bathroom Lukas",
  Bad: "Bathroom",
  "Bad OG": "Bathroom upstairs",
  Küche: "Kitchen",
  "Flur / Haustür": "Hallway / front door",
  Flur: "Hallway",
  "Gäste-WC EG": "Guest WC ground floor",
  "Gäste-WC UG": "Guest WC basement",
  "Gäste-WC EG & UG komplett": "Guest WCs ground floor & basement",
  "Terrasse / Garten": "Terrace / garden",
  Garten: "Garden",
  "Garten / Stellplatz / Vorgarten": "Garden / parking / front yard",
  Terrasse: "Terrace",
  Treppenhaus: "Stairwell",
  Wohnzimmer: "Living room",
  Waschküche: "Laundry",
  Schlafzimmer: "Bedroom",
  "Schlafzimmer Selina & Nico": "Bedroom Selina & Nico",
  Gästezimmer: "Guest room",
  Ankleideraum: "Dressing room",
  "Ankleideraum Lukas": "Dressing room Lukas",
  "Zimmer Lukas": "Lukas' room",
  Hobbyraum: "Hobby room",
  Kinderzimmer: "Kids' room",
  Badezimmer: "Bathroom",
  "Esszimmer": "Dining room",
  Balkon: "Balcony",
  Keller: "Cellar",
  Dachboden: "Attic",
  Büro: "Office",
  Abstellraum: "Storage room",
  Hauswirtschaftsraum: "Utility room",
  Garage: "Garage",
  Stellplatz: "Parking spot",
  Vorgarten: "Front yard",
  "Gesamtes Haus": "Whole house",
  "Alle Räume": "All rooms",
  "Terrasse und Garten": "Terrace and garden",
  "Garten und Terrasse": "Garden and terrace",
  Wäsche: "Laundry",
  Wohnen: "Living",
  Gemeinsam: "Shared",
  Woche: "Week",
};

/** Feste Einkaufskategorien aus lib/haushalt/shopping.ts. */
const KATEGORIE_EN: Record<string, string> = {
  Obst: "Fruit",
  Gemüse: "Vegetables",
  Fleisch: "Meat",
  Milch: "Dairy",
  Vorrat: "Pantry",
  "Obst und Gemüse": "Fruit and vegetables",
  "Obst & Gemüse": "Fruit & vegetables",
  Milchprodukte: "Dairy products",
  Kühlregal: "Chilled",
  Getränke: "Drinks",
  Haushalt: "Household",
  Sonstiges: "Other",
};

/** Rollen-Label aus lib/access.ts. */
const ROLLE_EN: Record<string, string> = {
  Admin: "Admin",
  Familie: "Family",
  Freund: "Friend",
  Gast: "Guest",
  TV: "TV",
};

/** Plan der Wochentage (lib/haushalt/wochenplan.ts). */
const WOCHENTAG_EN: Record<string, string> = {
  Montag: "Monday",
  Dienstag: "Tuesday",
  Mittwoch: "Wednesday",
  Donnerstag: "Thursday",
  Freitag: "Friday",
  Samstag: "Saturday",
  Sonntag: "Sunday",
};

function uebersetzung(sprache: Sprache, tabelle: Record<string, string>, wert: string): string {
  if (sprache !== "en") return wert;
  return tabelle[wert] ?? wert;
}

/** Bereichsname (id oder deutscher Titel). */
export function bereichName(sprache: Sprache, wert: string): string {
  if (sprache !== "en") return wert;
  return BEREICH_EN[wert] ?? BEREICH_DE_EN[wert] ?? wert;
}

/** Nav- und Hüllen-Label. */
export function navLabel(sprache: Sprache, label: string): string {
  return uebersetzung(sprache, NAV_EN, label);
}

/** Raumname; unbekannte Räume bleiben wie sie sind. */
export function raumName(sprache: Sprache, name: string): string {
  return uebersetzung(sprache, RAUM_EN, name);
}

/** Einkaufskategorie; unbekannte Kategorien bleiben wie sie sind. */
export function kategorieName(sprache: Sprache, kategorie: string): string {
  return uebersetzung(sprache, KATEGORIE_EN, kategorie);
}

/** Rollenname. */
export function rolleName(sprache: Sprache, rolle: string): string {
  return uebersetzung(sprache, ROLLE_EN, rolle);
}

/** Wochentag im Wochenplan. */
export function wochentagName(sprache: Sprache, tag: string): string {
  return uebersetzung(sprache, WOCHENTAG_EN, tag);
}

/**
 * Deutsche Raum-Wörter in bestehenden Titeln ersetzen (z. B. „Keller putzen“
 * bleibt Dateninhalt, aber „Flur“ in einem Labelsatz wird übersetzt).
 * Nur für kurze Oberflächentexte gedacht, nicht für Aufgabentitel.
 */
export function raumInText(sprache: Sprache, text: string): string {
  if (sprache !== "en") return text;
  return text
    .replace(/Terrasse \/ Garten/g, "Terrace / garden")
    .replace(/Garten \/ Stellplatz \/ Vorgarten/g, "Garden / parking / front yard")
    .replace(/Flur \/ Haustür/g, "Hallway / front door")
    .replace(/Gäste-WC EG & UG komplett/g, "Guest WCs ground floor & basement")
    .replace(/Gäste-WC EG/g, "Guest WC ground floor")
    .replace(/Gäste-WC UG/g, "Guest WC basement")
    .replace(/Bad UG/g, "Bathroom downstairs");
}

/** Etagen-Label aus lib/haushalt/board.ts. */
const ETAGE_EN: Record<string, string> = {
  "Oberste Etage": "Top floor",
  "Zweite Etage": "Second floor",
  "Erste Etage": "First floor",
  "Unterste Etage": "Ground floor",
  Erdgeschoss: "Ground floor",
  Untergeschoss: "Basement",
  Obergeschoss: "Upper floor",
  Außenbereich: "Outdoors",
};

/** Rhythmus- und Status-Label aus lib/rhythm.ts und lib/haushalt/board.ts. */
function zweiWörter(sprache: Sprache, wert: string, tabelle: Record<string, string>): string {
  if (sprache !== "en") return wert;
  if (tabelle[wert]) return tabelle[wert];
  const alleTage = /^Alle (\d+) Tage$/.exec(wert);
  if (alleTage) return `Every ${alleTage[1]} days`;
  const saison = /^Saisonal \((.+)\)$/.exec(wert);
  if (saison) return `Seasonal (${saison[1]})`;
  const halbjahr = /^Halbjährlich \((.+)\)$/.exec(wert);
  if (halbjahr) return `Twice a year (${halbjahr[1]})`;
  return wert;
}

const RHYTHMUS_EN: Record<string, string> = {
  Täglich: "Daily",
  Wöchentlich: "Weekly",
  "Wöchentlich (Rotation)": "Weekly (rotation)",
  Monatlich: "Monthly",
  "Alle 2 Wochen": "Every 2 weeks",
  "Alle 4 Wochen": "Every 4 weeks",
  "Alle 2–3 Wochen": "Every 2–3 weeks",
  "Alle 3 Monate": "Every 3 months",
  Halbjährlich: "Twice a year",
  Jährlich: "Yearly",
  Saisonal: "Seasonal",
  Einmalig: "Once",
  "Nach Bedarf": "On demand",
};

const STATUS_EN: Record<string, string> = {
  erledigt: "done",
  "ohne Bestätigung": "auto",
  "wartet auf Bestätigung": "waiting for approval",
  offen: "open",
  "nicht fällig": "not due",
};

export function etageName(sprache: Sprache, label: string): string {
  return uebersetzung(sprache, ETAGE_EN, label);
}

export function rhythmusName(sprache: Sprache, label: string): string {
  return zweiWörter(sprache, label, RHYTHMUS_EN);
}

export function statusName(sprache: Sprache, label: string): string {
  return uebersetzung(sprache, STATUS_EN, label);
}

/** Für Prüfungen: alle bekannten englischen Oberflächen-Begriffe. */
export const UI_EN_WERTE = {
  bereich: BEREICH_EN,
  nav: NAV_EN,
  raum: RAUM_EN,
  kategorie: KATEGORIE_EN,
  rolle: ROLLE_EN,
  wochentag: WOCHENTAG_EN,
} as const;
