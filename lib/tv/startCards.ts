/**
 * Die fünf Karten auf dem TV-Start (/tv) – an einer Stelle, damit Fernseher und
 * Handy dieselben Karten, Bilder und Ziele zeigen. Reine Daten, ohne DOM.
 */

export const START_CARD_IDS = ["heute", "essen", "haus", "tv", "spiele"] as const;
export type StartCardId = (typeof START_CARD_IDS)[number];

export interface StartCardAction {
  label: string;
  href: string;
}

export interface StartCard {
  slug: StartCardId;
  titel: string;
  hinweis: string;
  /** Kurzer ruhiger Satz für die Kartenfläche am Handy. */
  satz: string;
  href: string;
  /** Keyart 16:9 der Karte (für Bühnenkarten; TV-Start und Spiegel nutzen startArt). */
  art: string;
  /** Hintergrundkunst 16:9 der Karte (Altfeld der Bühne, gleiches Bild wie art). */
  bg: string;
  /** Keyart 16:9 der Karte für TV-Start, Spiegel und Kartenfläche. */
  startArt: string;
  /** Aktionen dieser Karte, die das Handy direkt am TV öffnen kann. */
  aktionen: StartCardAction[];
}

export const START_CARDS: StartCard[] = [
  {
    slug: "heute",
    titel: "Heute",
    hinweis: "Übersicht",
    satz: "Was heute im Haus ansteht.",
    href: "/tv/buehne",
    art: "/art/keyart/start/heute.jpg",
    bg: "/art/keyart/start/heute.jpg",
    startArt: "/art/keyart/start/heute.jpg",
    aktionen: [],
  },
  {
    slug: "essen",
    titel: "Essen",
    hinweis: "Was es gibt",
    satz: "Was es zu essen gibt und welche Kiste offen ist.",
    href: "/tv/essen",
    art: "/art/keyart/start/essen.jpg",
    bg: "/art/keyart/start/essen.jpg",
    startArt: "/art/keyart/start/essen.jpg",
    aktionen: [
      { label: "Kistenstaffel", href: "/tv/kisten" },
      { label: "Koch-Duell", href: "/tv/essen/duell" },
      { label: "Sammlung", href: "/tv/essen/sammlung" },
    ],
  },
  {
    slug: "haus",
    titel: "Haus",
    hinweis: "Was ansteht",
    satz: "Was in den Räumen ansteht und offen ist.",
    href: "/tv/haus",
    art: "/art/keyart/start/haus.jpg",
    bg: "/art/keyart/start/haus.jpg",
    startArt: "/art/keyart/start/haus.jpg",
    aktionen: [
      { label: "Müll", href: "/tv/muell" },
      { label: "Sonntag", href: "/tv/sonntag" },
    ],
  },
  {
    slug: "tv",
    titel: "TV",
    hinweis: "Steuern",
    satz: "Alle Bereiche auf einem Bild.",
    href: "/tv/uebersicht",
    art: "/art/keyart/start/tv.jpg",
    bg: "/art/keyart/start/tv.jpg",
    startArt: "/art/keyart/start/tv.jpg",
    aktionen: [
      { label: "Budget", href: "/tv/budget" },
      { label: "Chronik", href: "/tv/chronik" },
      { label: "Rückblick", href: "/tv/rueckblick" },
    ],
  },
  {
    slug: "spiele",
    titel: "Spiele",
    hinweis: "Runde läuft",
    satz: "FamilieParty, Kistenstaffel und Rückblick.",
    href: "/tv/spiele",
    art: "/art/keyart/start/spiele.jpg",
    bg: "/art/keyart/start/spiele.jpg",
    startArt: "/art/keyart/start/spiele.jpg",
    aktionen: [
      { label: "FamilieParty", href: "/tv/familieparty" },
      { label: "Kistenstaffel", href: "/tv/kisten" },
      { label: "Rückblick", href: "/tv/rueckblick" },
    ],
  },
];

/**
 * TV-Seiten, die das Handy im Spiegel und über Kartenaktionen öffnen darf.
 * Nur diese Wege sind erlaubt; alles andere wird abgelehnt.
 */
export const TV_MIRROR_PATHS = [
  "/tv/buehne",
  "/tv/essen",
  "/tv/essen/duell",
  "/tv/essen/sammlung",
  "/tv/haus",
  "/tv/uebersicht",
  "/tv/spiele",
  "/tv/kisten",
  "/tv/muell",
  "/tv/sonntag",
  "/tv/budget",
  "/tv/chronik",
  "/tv/rueckblick",
  "/tv/familieparty",
] as const;

export function isTvMirrorPath(value: unknown): value is string {
  return typeof value === "string" && (TV_MIRROR_PATHS as readonly string[]).includes(value);
}

export function isStartCard(value: unknown): value is StartCardId {
  return typeof value === "string" && (START_CARD_IDS as readonly string[]).includes(value);
}

export function startCard(id: StartCardId): StartCard {
  return START_CARDS.find((card) => card.slug === id) ?? START_CARDS[0];
}

/** Nächste Karte beim Wischen; an den Enden läuft die Reihe um. */
export function startCardStep(card: StartCardId, dir: "left" | "right"): StartCardId {
  const index = START_CARD_IDS.indexOf(card);
  const start = index < 0 ? 0 : index;
  const delta = dir === "left" ? 1 : -1;
  return START_CARD_IDS[(start + delta + START_CARD_IDS.length) % START_CARD_IDS.length];
}

/**
 * Welche alte TV-Stufe gehört zu einer Karte? Damit bleibt die bestehende
 * Bühne (TvStage) in Schritt, wenn eine Karte geöffnet wird.
 */
export function startCardStage(card: StartCardId): "heute" | "essen" | "haus" | "uebersicht" | "spiele" {
  switch (card) {
    case "heute":
      return "heute";
    case "essen":
      return "essen";
    case "haus":
      return "haus";
    case "tv":
      return "uebersicht";
    case "spiele":
      return "spiele";
  }
}
