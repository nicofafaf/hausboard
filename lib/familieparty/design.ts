/**
 * FamilieParty – eine Design-Quelle für alle Assets.
 *
 * Palette, Strichstärken, Karten, Shop-Items und Viertel stehen nur hier.
 * `scripts/familieparty-assets.mjs` erzeugt daraus die SVGs in
 * `public/assets/familieparty/`, das Hauptmenü setzt dieselben Werte als
 * CSS-Variablen. Keine Datei bringt eigene Farben mit.
 *
 * Belege für die Inhalte:
 * - Karten „Schlüssel": Schlüsselfelder aus `board.ts` (CITY_FIELDS) und
 *   Schlüsselknoten aus `board-graph.ts` (BOARD_NODES, effect.kind "schluessel").
 * - Karten „Rennen": `minigames/race-cards.json` (8 Karten, Nummern 9–16).
 * - Karten „Ü-Event": aktive Module aus `minigames/catalog.ts`.
 * - Karten „Sonder": Brettrollen aus `BOARD_EFFECT_LABELS` (board-graph.ts).
 * - Shop-Items: `items.ts` (9 Items, feste Preise).
 * - Viertel: `BOARD_QUARTERS` (board-graph.ts), je 4 Knoten.
 */

export const FP_PALETTE = {
  ink: "#0b0d10",
  inkRaised: "#131a22",
  inkCard: "#18212b",
  brass: "#c8a97e",
  brassDeep: "#8f7448",
  brassBright: "#e6d3ae",
  cream: "#f2ead9",
  creamMuted: "#cfc4ae",
  teal: "#17414b",
  tealDeep: "#0e2a31",
  wine: "#7a2b3a",
  wineDeep: "#4d1a25",
  olive: "#6b7a4b",
  oliveDeep: "#434d2f",
  slate: "#5b6b78",
  slateDeep: "#37424c",
  ember: "#b4553f",
  moss: "#5f8a6a",
} as const;

/** Strichstärken in SVG-Einheiten; alle Assets zeichnen mit diesen Werten. */
export const FP_STROKE = {
  hair: 1.5,
  line: 2.5,
  motif: 3.5,
  bold: 5,
  frame: 7,
} as const;

/** Kartenformat 3:4, damit die Handkarten am Handy hochkant stehen. */
export const FP_CARD = { width: 750, height: 1000 } as const;
export const FP_TILE = { width: 480, height: 480 } as const;
export const FP_ICON = { width: 256, height: 256 } as const;

export type FamiliePartyCardType = "schluessel" | "rennen" | "uebung" | "sonder";

export interface FamiliePartyCardTypeStyle {
  label: string;
  /** Eigene Form: unterscheidet die Typen ohne Farbe. */
  shape: "notched" | "chevron" | "badge" | "square";
  /** Eigene Flächenfüllung hinter dem Motiv. */
  pattern: "keyhole" | "stripes" | "dots" | "crosshatch";
  accent: string;
  accentDeep: string;
}

export const FP_CARD_TYPES: Record<FamiliePartyCardType, FamiliePartyCardTypeStyle> = {
  schluessel: {
    label: "Schlüsselkarte",
    shape: "notched",
    pattern: "keyhole",
    accent: FP_PALETTE.brass,
    accentDeep: FP_PALETTE.brassDeep,
  },
  rennen: {
    label: "Rennkarte",
    shape: "chevron",
    pattern: "stripes",
    accent: FP_PALETTE.ember,
    accentDeep: FP_PALETTE.wineDeep,
  },
  uebung: {
    label: "Übungskarte",
    shape: "badge",
    pattern: "dots",
    accent: FP_PALETTE.moss,
    accentDeep: FP_PALETTE.oliveDeep,
  },
  sonder: {
    label: "Sonderkarte",
    shape: "square",
    pattern: "crosshatch",
    accent: FP_PALETTE.slate,
    accentDeep: FP_PALETTE.slateDeep,
  },
};

export interface FamiliePartyCard {
  id: string;
  type: FamiliePartyCardType;
  name: string;
  /** Ort oder Rolle, aus der Karte stammt diese Zeile. */
  kicker: string;
  /** Wirkung in einem Satz, aus dem Spiel übernommen. */
  effect: string;
  /** Taler-Wert, nur wo belegt; sonst null. */
  taler: number | null;
  /** Schlüsselart, nur bei Typ "schluessel". */
  key?: "haus" | "golden" | "rostig";
  /** Eigenes Bildmotiv: Schlüssel für die Zeichenroutine im Generator. */
  motif: string;
  /** Beleg im Repo. */
  source: string;
}

export const FP_CARDS: readonly FamiliePartyCard[] = [
  // --- 8 Schlüsselkarten ---------------------------------------------------
  {
    id: "schluessel-museum",
    type: "schluessel",
    name: "Zweirad- und NSU-Museum",
    kicker: "Neckarsulm Altstadt",
    effect: "Zwischen alten Motorrädern findest du einen Hausschlüssel.",
    taler: null,
    key: "haus",
    motif: "museum",
    source: "lib/games/familieparty/board.ts · Feld museum",
  },
  {
    id: "schluessel-stadtkirche",
    type: "schluessel",
    name: "Stadtkirche",
    kicker: "Neckarsulm Altstadt",
    effect: "In der Stadtkirche glänzt ein goldener Schlüssel im Licht.",
    taler: null,
    key: "golden",
    motif: "kirche",
    source: "lib/games/familieparty/board.ts · Feld stadtkirche",
  },
  {
    id: "schluessel-kilian",
    type: "schluessel",
    name: "Kilianskirche",
    kicker: "Heilbronn Mitte",
    effect: "Hinter der Kilianskirche liegt ein rostiger Schlüssel im Gebüsch.",
    taler: null,
    key: "rostig",
    motif: "kirche-turm",
    source: "lib/games/familieparty/board.ts · Feld kilian",
  },
  {
    id: "schluessel-neckarturm",
    type: "schluessel",
    name: "Neckarturm",
    kicker: "Heilbronn Mitte",
    effect: "Oben am Neckarturm findest du einen zweiten goldenen Schlüssel.",
    taler: null,
    key: "golden",
    motif: "turm",
    source: "lib/games/familieparty/board.ts · Feld neckarturm",
  },
  {
    id: "schluessel-bildungscampus",
    type: "schluessel",
    name: "Bildungscampus",
    kicker: "Bildung",
    effect: "Auf dem Bildungscampus steckt ein Hausschlüssel in einer Bank.",
    taler: null,
    key: "haus",
    motif: "bank",
    source: "lib/games/familieparty/board.ts · Feld bildungscampus",
  },
  {
    id: "schluessel-trappensee",
    type: "schluessel",
    name: "Trappensee",
    kicker: "Böckingen & draußen",
    effect: "Am Trappensee liegt ein rostiger Schlüssel zwischen den Steinen.",
    taler: null,
    key: "rostig",
    motif: "see",
    source: "lib/games/familieparty/board.ts · Feld trappensee",
  },
  {
    id: "schluessel-fund-golden",
    type: "schluessel",
    name: "Goldener Schlüsselfund",
    kicker: "Böckingen",
    effect: "Die Zielmarke wandert weiter, ein goldener Schlüssel bleibt.",
    taler: null,
    key: "golden",
    motif: "fund",
    source: "board-graph.ts · Knoten schluesselfund-golden",
  },
  {
    id: "schluessel-fund-rostig",
    type: "schluessel",
    name: "Rostiger Schlüsselfund",
    kicker: "Horkheim",
    effect: "Kurz vor der Schleuse liegt ein rostiger Schlüssel im Kies.",
    taler: null,
    key: "rostig",
    motif: "kies",
    source: "board-graph.ts · Knoten schluesselfund-rostig",
  },

  // --- 8 Rennkarten --------------------------------------------------------
  {
    id: "rennen-hafenlauf",
    type: "rennen",
    name: "Hafenlauf",
    kicker: "Karte 9 · abwechselnd",
    effect: "Acht Schritte, vier Checkpoints. Wer zuerst im Ziel ist, beendet das Rennen.",
    taler: null,
    motif: "hafen",
    source: "minigames/race-cards.json · hafenlauf",
  },
  {
    id: "rennen-hafenlauf-nord",
    type: "rennen",
    name: "Hafenlauf Nordkai",
    kicker: "Karte 10 · halten",
    effect: "Halte kurz und lass im richtigen Moment los. Drei saubere Halte bis zum Checkpoint.",
    taler: null,
    motif: "kai-nord",
    source: "minigames/race-cards.json · hafenlauf-nord",
  },
  {
    id: "rennen-hafenlauf-sued",
    type: "rennen",
    name: "Hafenlauf Südkai",
    kicker: "Karte 11 · Takt",
    effect: "Tippe im Takt. Sechs Takte bis zum Checkpoint, kein Tipp daneben.",
    taler: null,
    motif: "kai-sued",
    source: "minigames/race-cards.json · hafenlauf-sued",
  },
  {
    id: "rennen-hafenlauf-west",
    type: "rennen",
    name: "Hafenlauf Westtor",
    kicker: "Karte 12 · Richtung",
    effect: "Folge dem Pfeil: links oder rechts. Acht richtige Richtungen bis zum Checkpoint.",
    taler: null,
    motif: "tor-west",
    source: "minigames/race-cards.json · hafenlauf-west",
  },
  {
    id: "rennen-hafenlauf-ost",
    type: "rennen",
    name: "Hafenlauf Ostschleuse",
    kicker: "Karte 13 · abwechselnd",
    effect: "Tippe abwechselnd links und rechts. Acht Schritte pro Checkpoint.",
    taler: null,
    motif: "schleuse-ost",
    source: "minigames/race-cards.json · hafenlauf-ost",
  },
  {
    id: "rennen-hafenlauf-nacht",
    type: "rennen",
    name: "Hafenlauf bei Nacht",
    kicker: "Karte 14 · Takt",
    effect: "Tippe im Takt der Laternen. Sieben Takte bis zum Checkpoint.",
    taler: null,
    motif: "nacht-laterne",
    source: "minigames/race-cards.json · hafenlauf-nacht",
  },
  {
    id: "rennen-hafenlauf-regen",
    type: "rennen",
    name: "Hafenlauf im Regen",
    kicker: "Karte 15 · halten",
    effect: "Halte eine Sekunde und lass dann los. Sechs saubere Halte bis zum Checkpoint.",
    taler: null,
    motif: "regen",
    source: "minigames/race-cards.json · hafenlauf-regen",
  },
  {
    id: "rennen-hafenlauf-binnen",
    type: "rennen",
    name: "Hafenlauf Binnenhafen",
    kicker: "Karte 16 · Richtung",
    effect: "Folge dem Pfeil: links oder rechts. Neun richtige Richtungen bis zum Checkpoint.",
    taler: null,
    motif: "binnenhafen",
    source: "minigames/race-cards.json · hafenlauf-binnen",
  },

  // --- 7 Übungskarten ------------------------------------------------------
  {
    id: "uebung-schleusenwaerter",
    type: "uebung",
    name: "Schleusenwärter",
    kicker: "Flaggschiff · Zeitspiel",
    effect: "Drei Schleusungen; die Summe der Abweichung entscheidet.",
    taler: null,
    motif: "schleuse",
    source: "minigames/catalog.ts · schleusenwaerter",
  },
  {
    id: "uebung-glockentakt",
    type: "uebung",
    name: "Glockentakt",
    kicker: "Flaggschiff · Zeitspiel",
    effect: "Perfekte und gute Schläge im Glockenmuster zählen.",
    taler: null,
    motif: "glocke",
    source: "minigames/catalog.ts · glockentakt",
  },
  {
    id: "uebung-basstakt",
    type: "uebung",
    name: "Basstakt",
    kicker: "Flaggschiff · Zeitspiel",
    effect: "Gehaltene Schläge zählen; Tempodrift kostet Punkte.",
    taler: null,
    motif: "bass",
    source: "minigames/catalog.ts · basstakt",
  },
  {
    id: "uebung-blitzduell",
    type: "uebung",
    name: "Blitzduell",
    kicker: "Flaggschiff · Best of 3",
    effect: "Wer zuerst zwei Runden holt, gewinnt. Fehlstart verliert die Runde.",
    taler: null,
    motif: "blitz",
    source: "minigames/catalog.ts · blitzduell",
  },
  {
    id: "uebung-blindstopp",
    type: "uebung",
    name: "Blindstopp",
    kicker: "Flaggschiff · Schätzen",
    effect: "In Best of 3 gewinnt, wer öfter näher an fünf Sekunden stoppt.",
    taler: null,
    motif: "stoppuhr",
    source: "minigames/catalog.ts · blindstopp",
  },
  {
    id: "uebung-zahlenjagd",
    type: "uebung",
    name: "Zahlenjagd",
    kicker: "Bestand · Zeitspiel",
    effect: "Richtige Zahlen in der Zeit zählen; die größte Zahl im Feld ist gesucht.",
    taler: null,
    motif: "zahlen",
    source: "minigames/games.ts · zahlenjagd",
  },
  {
    id: "uebung-merkfolge",
    type: "uebung",
    name: "Merkfolge",
    kicker: "Bestand · Zeitspiel",
    effect: "Die richtig behaltenen Schritte zählen, ein Fehler beendet die Folge.",
    taler: null,
    motif: "folge",
    source: "minigames/games.ts · merkfolge",
  },

  // --- 7 Sonderkarten ------------------------------------------------------
  {
    id: "sonder-duell",
    type: "sonder",
    name: "Duell am Neckar",
    kicker: "Sonderfeld",
    effect: "Ein Duell während des Zuges; danach folgt das normale Rundenminispiel.",
    taler: null,
    motif: "duell",
    source: "board-graph.ts · BOARD_EFFECT_LABELS.duell",
  },
  {
    id: "sonder-ereignis",
    type: "sonder",
    name: "Ereignis am Neckar",
    kicker: "Sonderfeld",
    effect: "Ein bewusst benanntes Ereignis ohne Ort auf der Karte.",
    taler: null,
    motif: "ereignis",
    source: "board-graph.ts · Feld ereignis-neckar",
  },
  {
    id: "sonder-shop",
    type: "sonder",
    name: "Shop am Weindorf",
    kicker: "Sonderfeld",
    effect: "Drei Karten liegen aus, höchstens ein Kauf pro Besuch.",
    taler: null,
    motif: "shop",
    source: "board-graph.ts · Knoten local-weindorf",
  },
  {
    id: "sonder-nacht",
    type: "sonder",
    name: "Nachtfeld Laube",
    kicker: "Sonderfeld",
    effect: "Nachts zählt jeder Wurf am Bukowski-Feld mindestens drei.",
    taler: null,
    motif: "nacht",
    source: "board-graph.ts · BOARD_EFFECT_LABELS.nacht",
  },
  {
    id: "sonder-gabelung",
    type: "sonder",
    name: "Gabelung Stadtpark",
    kicker: "Sonderfeld",
    effect: "Hauptweg oder Abkürzung über die Laube – du wählst den Weg.",
    taler: 2,
    motif: "gabelung",
    source: "board-graph.ts · BOARD_SHORTCUT_COST",
  },
  {
    id: "sonder-finale",
    type: "sonder",
    name: "Schleuse Horkheim",
    kicker: "Finale",
    effect: "Am Ende werden alle Schlüssel in die Schleuse gesteckt.",
    taler: null,
    motif: "finale",
    source: "board-graph.ts · BOARD_FINAL_ID",
  },
  {
    id: "sonder-zielmarke",
    type: "sonder",
    name: "Wandernde Zielmarke",
    kicker: "Finale bis Altstadt",
    effect: "Nur exaktes Landen löst aus; ein Treffer gibt einen Schlüssel.",
    taler: null,
    motif: "zielmarke",
    source: "board-graph.ts · BOARD_GOAL_POSITIONS",
  },
];

export interface FamiliePartyShopItem {
  id: string;
  name: string;
  price: number;
  effect: string;
  motif: string;
}

/** Neun Items aus `items.ts`; Preis und Wirkung sind dort belegt. */
export const FP_SHOP_ITEMS: readonly FamiliePartyShopItem[] = [
  { id: "fahrkarte", name: "Fahrkarte", price: 5, effect: "Drei Felder weiter, ohne zu würfeln.", motif: "fahrkarte" },
  { id: "taschenlampe", name: "Taschenlampe", price: 5, effect: "Nachtsicht und die nächste Abkürzung wird sichtbar.", motif: "taschenlampe" },
  { id: "glueckswuerfel", name: "Glückswürfel", price: 8, effect: "Einmal einen Wurf zwischen 1 und 10 wählen.", motif: "wuerfel" },
  { id: "funkgeraet", name: "Funkgerät", price: 9, effect: "Genau eine kurze Nachricht an eine Mitspieler-Person.", motif: "funkgeraet" },
  { id: "bootsschluessel", name: "Bootsschlüssel", price: 10, effect: "Vom linken Ufer direkt zum Hauptbahnhof.", motif: "bootsschluessel" },
  { id: "brezel", name: "Brezel", price: 12, effect: "Nach dem Feld gibt es einen zusätzlichen Wurf.", motif: "brezel" },
  { id: "stadtplan", name: "Stadtplan", price: 12, effect: "Beim nächsten Weg: Hauptweg oder Abkürzung.", motif: "stadtplan" },
  { id: "bukowski", name: "Bukowski-Armband", price: 7, effect: "Weicht einer Begegnung aus; nachts zählt jeder Wurf mindestens 3.", motif: "armband" },
  { id: "schleusenmarke", name: "Schleusen-Marke", price: 15, effect: "Einmal Einlass an der Schleuse Horkheim, plus 5 Taler.", motif: "marke" },
];

export interface FamiliePartyCurrency {
  id: string;
  name: string;
  motif: string;
  note: string;
}

/** Taler und die drei Schlüsselarten aus `lib/games/types.ts`. */
export const FP_CURRENCIES: readonly FamiliePartyCurrency[] = [
  { id: "taler", name: "Taler", motif: "taler", note: "Treibstoff: bezahlt Items und Abkürzungen." },
  { id: "schluessel-haus", name: "Hausschlüssel", motif: "key-haus", note: "Wert 1 Schlüssel." },
  { id: "schluessel-golden", name: "Goldener Schlüssel", motif: "key-golden", note: "Wert 1 Schlüssel." },
  { id: "schluessel-rostig", name: "Rostiger Schlüssel", motif: "key-rostig", note: "Wert 1 Schlüssel." },
];

export interface FamiliePartyQuarterTile {
  id: string;
  name: string;
  short: string;
  /** Feldnummern (1-basiert angezeigt) aus `board.ts` · CITY_FIELDS. */
  fields: readonly number[];
  /** Lesbare Spanne für die Kachel, z. B. „5–7 · 20“. */
  rangeLabel: string;
  motif: string;
  tone: string;
}

/**
 * Fünf Viertel der gespielten Stadtkarte (`board.ts` · CITY_QUARTERS), damit
 * die Kacheln zu dem Brett passen, das `FamiliePartyTv` wirklich rendert.
 * Das Schleusenfeld 20 gehört laut CITY_FIELDS zum Viertel „Neckar & Schleuse".
 */
export const FP_QUARTERS: readonly FamiliePartyQuarterTile[] = [
  { id: "neckarsulm", name: "Neckarsulm", short: "NSU", fields: [1, 2, 3, 4], rangeLabel: "1–4", motif: "viertel-neckarsulm", tone: FP_PALETTE.teal },
  { id: "neckar", name: "Neckar & Schleuse", short: "Neckar", fields: [5, 6, 7, 20], rangeLabel: "5–7 · 20", motif: "viertel-neckar", tone: FP_PALETTE.olive },
  { id: "heilbronn", name: "Heilbronn Mitte", short: "Mitte", fields: [8, 9, 10, 11], rangeLabel: "8–11", motif: "viertel-heilbronn", tone: FP_PALETTE.wine },
  { id: "bildung", name: "Bildung", short: "Bildung", fields: [12, 13, 14, 15], rangeLabel: "12–15", motif: "viertel-bildung", tone: FP_PALETTE.slate },
  { id: "boeckingen", name: "Böckingen & draußen", short: "Böckingen", fields: [16, 17, 18, 19], rangeLabel: "16–19", motif: "viertel-boeckingen", tone: FP_PALETTE.brassDeep },
];

/** Dateien der drei gelieferten Fotos; sie bleiben Rasterbilder. */
export const FP_PHOTOS = {
  hero: "/assets/familieparty/keyart-mainmenu.jpg",
  cardBack: "/assets/familieparty/card-back.jpg",
  backdrop: "/assets/familieparty/backdrop-neckar.jpg",
} as const;

export const FP_ASSET_BASE = "/assets/familieparty";

export function fpCardAsset(id: string): string {
  return `${FP_ASSET_BASE}/cards/${id}.svg`;
}

export function fpShopAsset(id: string): string {
  return `${FP_ASSET_BASE}/shop/${id}.svg`;
}

export function fpQuarterAsset(id: string): string {
  return `${FP_ASSET_BASE}/tiles/${id}.svg`;
}

export function fpCurrencyAsset(id: string): string {
  return `${FP_ASSET_BASE}/currency/${id}.svg`;
}
