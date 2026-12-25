/**
 * Die fünf Karten auf dem TV-Start (/tv) – an einer Stelle, damit Fernseher und
 * Handy dieselben Karten, Bilder und Ziele zeigen. Reine Daten, ohne DOM.
 */

export const START_CARD_IDS = ["heute", "essen", "haus", "tv", "spiele"] as const;
export type StartCardId = (typeof START_CARD_IDS)[number];

export interface StartCard {
  slug: StartCardId;
  titel: string;
  hinweis: string;
  href: string;
  art: string;
  bg: string;
}

export const START_CARDS: StartCard[] = [
  {
    slug: "heute",
    titel: "Heute",
    hinweis: "Übersicht",
    href: "/tv/buehne",
    art: "/art/karten/heute-v1.svg",
    bg: "/art/keyart/heute-v1.png",
  },
  {
    slug: "essen",
    titel: "Essen",
    hinweis: "Was es gibt",
    href: "/tv/essen",
    art: "/art/karten/essen-v1.svg",
    bg: "/art/keyart/essen-v1.svg",
  },
  {
    slug: "haus",
    titel: "Haus",
    hinweis: "Was ansteht",
    href: "/tv/haus",
    art: "/art/karten/haus-v1.svg",
    bg: "/art/keyart/haus-v1.svg",
  },
  {
    slug: "tv",
    titel: "TV",
    hinweis: "Steuern",
    href: "/tv/uebersicht",
    art: "/art/karten/tv-v1.svg",
    bg: "/art/keyart/tv-v1.svg",
  },
  {
    slug: "spiele",
    titel: "Spiele",
    hinweis: "Runde läuft",
    href: "/tv/spiele",
    art: "/art/karten/spiele-v1.svg",
    bg: "/art/keyart/spiele-v1.svg",
  },
];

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
