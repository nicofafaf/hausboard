/**
 * Die sechs Figuren des Salons (HausBoard-Spielwelt) an einer Stelle.
 *
 * Deckungsgleich mit `lib/spiele/ruhm.ts` (Ruhmesregal) und
 * `plans/hausboard-welt.md` §7. Jede Figur hat eine klare Silhouette, ein
 * Siegel, einen eigenen kurzen Zweiklang und eine ruhige Sage. Gezeichnet
 * werden die Figuren in `components/game/juice/Figur.tsx` (eigenes SVG).
 */

export type FigurId =
  | "wettmeister"
  | "kleine-flamme"
  | "talerhueter"
  | "mondwaechter"
  | "schluesselwart"
  | "chronistin";

export type FigurZustand = "IDLE" | "AKTIV_BEREIT" | "AKTION" | "SIEG_FREUDE" | "TREFFER_PECH";

export type SiegelArt = "rad" | "flamme" | "waage" | "mond" | "schluessel" | "feder";

export interface SalonFigur {
  id: FigurId;
  name: string;
  rolle: string;
  /** TV-Ziel oder Spiel, für das die Figur zuständig ist. */
  spiel: string;
  /** Pfadstück unter /tv/ (oder leer für Übersicht). */
  spielPfad: string;
  siegel: SiegelArt;
  sage: string;
  /** Zwei Töne (Hz) für den kurzen Ruf am Handy. */
  klang: readonly [number, number];
  /** Fertige Figurenkunst (WebP, 3:4, 880×1184) unter /public. */
  bild: string;
  /** Atemdauer in ms, versetzt, damit die Figuren nicht im Gleichtakt atmen. */
  atemMs: number;
  versatzMs: number;
}

export const FIGUR_ZUSTAENDE: readonly FigurZustand[] = [
  "IDLE",
  "AKTIV_BEREIT",
  "AKTION",
  "SIEG_FREUDE",
  "TREFFER_PECH",
];

export const SALON_FIGUREN: readonly SalonFigur[] = [
  {
    id: "wettmeister",
    name: "Wettmeister",
    rolle: "Hausherr des Salons",
    spiel: "FamilieParty",
    spielPfad: "/tv/familieparty",
    siegel: "rad",
    sage: "Er ruft die Runde aus und dreht das Rad. Wer bei ihm sitzt, spielt um den Abend.",
    klang: [392, 523],
    bild: "/art/salon/figur-wettmeister.webp",
    atemMs: 4600,
    versatzMs: 0,
  },
  {
    id: "kleine-flamme",
    name: "Kleine Flamme",
    rolle: "Lehrling des Hauses",
    spiel: "Activity",
    spielPfad: "/tv/activity",
    siegel: "flamme",
    sage: "Sie zündet den ersten Begriff an und hält das Atelier warm. Wer sie ansieht, weiß: Jetzt zählt jede Sekunde.",
    klang: [659, 880],
    bild: "/art/salon/figur-kleine-flamme.webp",
    atemMs: 3200,
    versatzMs: 420,
  },
  {
    id: "talerhueter",
    name: "Talerhüter",
    rolle: "Kassenwart am Tisch",
    spiel: "Schwarzmarkt",
    spielPfad: "/tv/schwarzmarkt",
    siegel: "waage",
    sage: "Er wiegt Einsatz und Gewinn an der Waage. Bei ihm bleibt kein Taler ungezählt.",
    klang: [440, 554],
    bild: "/art/salon/figur-talerhueter.webp",
    atemMs: 5200,
    versatzMs: 840,
  },
  {
    id: "mondwaechter",
    name: "Mondwächter",
    rolle: "Zeitwächter am Fenster",
    spiel: "Nullstunde",
    spielPfad: "/tv/nullstunde",
    siegel: "mond",
    sage: "Er trägt die Mondsichel und zählt die letzten Sekunden. Sein Licht wird leiser, wenn die Zeit knapp wird.",
    klang: [294, 440],
    bild: "/art/salon/figur-mondwaechter.webp",
    atemMs: 6000,
    versatzMs: 1260,
  },
  {
    id: "schluesselwart",
    name: "Schlüsselwart",
    rolle: "Wächter der Tür",
    spiel: "Kopfgeld",
    spielPfad: "/tv/kopfgeld",
    siegel: "schluessel",
    sage: "Er öffnet die Türen und hält die Laterne über die Aufgabenkarten. Sein Ring öffnet jedes Feld.",
    klang: [262, 349],
    bild: "/art/salon/figur-schluesselwart.webp",
    atemMs: 5000,
    versatzMs: 1680,
  },
  {
    id: "chronistin",
    name: "Chronistin",
    rolle: "Schreibt den Abend mit",
    spiel: "Rückblick",
    spielPfad: "/tv/rueckblick",
    siegel: "feder",
    sage: "Sie schreibt jede Partie in ihr Buch. Was am Tisch geschah, bleibt bei ihr geschrieben.",
    klang: [349, 466],
    bild: "/art/salon/figur-chronistin.webp",
    atemMs: 5600,
    versatzMs: 2100,
  },
] as const;

export const FIGUR_NACH_ID: Record<FigurId, SalonFigur> = Object.fromEntries(
  SALON_FIGUREN.map((figur) => [figur.id, figur]),
) as Record<FigurId, SalonFigur>;

/** Fester Platz je Spiel im Salon (Reihenfolge wie /tv/spiele). */
export const SALON_PLAETZE: ReadonlyArray<{
  slug: string;
  titel: string;
  figur: FigurId;
  ziel: string;
}> = [
  { slug: "familieparty", titel: "FamilieParty", figur: "wettmeister", ziel: "/tv/familieparty" },
  { slug: "activity", titel: "Activity", figur: "kleine-flamme", ziel: "/tv/activity" },
  { slug: "kopfgeld", titel: "Kopfgeld", figur: "schluesselwart", ziel: "/tv/kopfgeld" },
  { slug: "nullstunde", titel: "Nullstunde", figur: "mondwaechter", ziel: "/tv/nullstunde" },
  { slug: "schwarzmarkt", titel: "Schwarzmarkt", figur: "talerhueter", ziel: "/tv/schwarzmarkt" },
  { slug: "kistenstaffel", titel: "Kistenstaffel", figur: "talerhueter", ziel: "/tv/kisten" },
  { slug: "rueckblick", titel: "Rückblick", figur: "chronistin", ziel: "/tv/rueckblick" },
];

const PLATZ_NACH_SLUG = new Map(SALON_PLAETZE.map((platz) => [platz.slug, platz]));

/** Weitere Karten des Handy-Hubs (/bereich/spiele), die eine Figur tragen. */
export const HUB_FIGUREN: Readonly<Record<string, FigurId>> = {
  solo: "mondwaechter",
  partie: "schluesselwart",
  bestenliste: "chronistin",
};

export function figurFuerPlatz(slug: string): SalonFigur | null {
  const platz = PLATZ_NACH_SLUG.get(slug);
  if (platz) return FIGUR_NACH_ID[platz.figur];
  const hub = HUB_FIGUREN[slug];
  return hub ? FIGUR_NACH_ID[hub] : null;
}

/** Zielspiel einer Figur, z. B. für den Übergang am TV. */
export function figurFuerPfad(pfad: string): SalonFigur | null {
  const treffer = SALON_FIGUREN.find((figur) => pfad === figur.spielPfad || pfad.startsWith(`${figur.spielPfad}/`));
  if (treffer) return treffer;
  if (pfad === "/tv/kisten" || pfad.startsWith("/tv/kisten/")) return FIGUR_NACH_ID.talerhueter;
  if (pfad === "/tv/spiele" || pfad.startsWith("/tv/spiele/")) return FIGUR_NACH_ID.wettmeister;
  return null;
}

/** Kurzer Platzhalter-Text für Screenreader und aria-label. */
export function figurLabel(figur: FigurId, zustand: FigurZustand = "IDLE"): string {
  return `${FIGUR_NACH_ID[figur].name}, ${zustand}`;
}

/** Figur je Spielbereich (TV und Handy). Jedes der fünf Spiele hat genau eine Figur. */
export const SPIEL_FIGUREN: Readonly<Record<string, FigurId>> = {
  familieparty: "wettmeister",
  activity: "kleine-flamme",
  kopfgeld: "schluesselwart",
  nullstunde: "mondwaechter",
  schwarzmarkt: "talerhueter",
};

/** Platz jeder Figur an der Salon-Bühne (Reihenfolge des Auftritts, links nach rechts). */
export const BUEHNEN_PLAETZE: ReadonlyArray<{
  platz: number;
  figur: FigurId;
  aufgabe: string;
}> = [
  { platz: 1, figur: "wettmeister", aufgabe: "FamilieParty: Runde ausrufen, Rad drehen" },
  { platz: 2, figur: "kleine-flamme", aufgabe: "Activity: Begriff entzünden, Zeit halten" },
  { platz: 3, figur: "schluesselwart", aufgabe: "Kopfgeld: Türen öffnen, Laterne über das Ziel" },
  { platz: 4, figur: "mondwaechter", aufgabe: "Nullstunde: Zylinder zählen, letzte Sekunden" },
  { platz: 5, figur: "talerhueter", aufgabe: "Schwarzmarkt: Taler wiegen, Handel buchen" },
  { platz: 6, figur: "chronistin", aufgabe: "Rückblick: Partie aufschreiben, Chronik führen" },
];

export function figurFuerSpiel(spiel: string): FigurId {
  return SPIEL_FIGUREN[spiel] ?? "wettmeister";
}
