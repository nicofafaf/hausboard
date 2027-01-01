/**
 * Die fünf Karten auf dem TV-Start (/tv) und am Handy – abgeleitet aus dem
 * Bereichsmodell in lib/shell/areas.ts. So zeigen Fernseher, Handy und
 * Fernbedienung dieselben fünf Bereiche in derselben Reihenfolge.
 * Reine Daten, ohne DOM.
 */
import { AREAS, AREA_IDS, type AreaId } from "@/lib/shell/areas";

export const START_CARD_IDS = AREA_IDS;
export type StartCardId = AreaId;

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
  /**
   * Alle Aktionen dieser Karte (ihre TV-Unterseiten), die das Handy direkt am
   * TV öffnen kann – vollständig, nicht abgeschnitten. So bleibt auch die
   * Haus-Aktion „Übersicht“ in der Fernbedienung erreichbar.
   */
  aktionen: StartCardAction[];
}

export const START_CARDS: StartCard[] = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area) => ({
    slug: area.id,
    titel: area.title,
    hinweis: area.hint,
    satz: area.sentence,
    href: area.tvHref,
    art: area.art,
    bg: area.art,
    startArt: area.art,
    aktionen: area.tvSubs.map((sub) => ({ label: sub.label, href: sub.href })),
  }));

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
  "/tv/offen",
  "/tv/spiele",
  "/tv/kisten",
  "/tv/muell",
  "/tv/sonntag",
  "/tv/budget",
  "/tv/chronik",
  "/tv/rueckblick",
  "/tv/familieparty",
  "/tv/erinnerung",
  "/tv/activity",
  "/tv/zug",
  "/tv/pack",
  "/tv/einstellungen",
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
    case "alltag":
    case "haus":
      return "haus";
    case "kueche":
      return "essen";
    case "spiele":
      return "spiele";
    default:
      return "uebersicht";
  }
}
