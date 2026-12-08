/**
 * Die gemeinsame Bereichshülle als reine Daten: vier Abschnitte in fester
 * Reihenfolge, drei bis acht Karten und genau eine Hauptaktion.
 * Die Hülle kennt keinen Bereich – sie bekommt nur Inhalte.
 */
import { keyDirection, swipeStep } from "./carousel";

export type AreaSection = "kopf" | "buehne" | "reihe" | "fuss";

/** Von oben nach unten. Diese Reihenfolge ist die Hülle. */
export const AREA_SECTIONS = ["kopf", "buehne", "reihe", "fuss"] as const;

export const CARD_MIN = 3;
/** Der Spiele-Katalog hat acht Ziele; die Reihe ist ein Scroller, keine Tabelle. */
export const CARD_MAX = 8;

export interface AreaCard {
  id: string;
  title: string;
  /** Zahl oder kurzer Wert, immer mit Einheit daneben. */
  value: string;
  unit: string;
  hint?: string;
  href: string;
}

export interface AreaAction {
  label: string;
  hint?: string;
  /** Ziel, wenn die Aktion nur verlinkt. */
  href?: string;
  /** Aufgabe, die mit einem Klick erledigt wird. */
  taskId?: string;
}

export interface AreaPageContent {
  title: string;
  sentence: string;
  backHref?: string;
  backLabel?: string;
  cards: AreaCard[];
  action: AreaAction;
}

export interface AreaPageModel {
  sections: AreaSection[];
  title: string;
  sentence: string;
  backHref: string;
  backLabel: string;
  cards: AreaCard[];
  action: AreaAction;
}

/** „12 offen" – Zahl mit Einheit, wie sie auf der Karte steht. */
export function cardLabel(card: AreaCard): string {
  return `${card.value} ${card.unit}`.trim();
}

export function buildAreaPage(content: AreaPageContent): AreaPageModel {
  if (!content.title.trim()) throw new Error("Ein Bereich braucht einen Namen.");
  if (!content.sentence.trim()) throw new Error("Ein Bereich braucht einen Satz.");
  if (content.cards.length < CARD_MIN || content.cards.length > CARD_MAX) {
    throw new Error(`Die Reihe zeigt drei bis acht Karten, nicht ${content.cards.length}.`);
  }
  for (const card of content.cards) {
    if (!card.href.startsWith("/")) throw new Error(`Karte ${card.id} braucht ein Ziel.`);
    if (!card.unit.trim()) throw new Error(`Karte ${card.id} braucht eine Einheit.`);
  }
  if (!content.action.label.trim()) throw new Error("Es fehlt die Hauptaktion.");
  if (!content.action.href && !content.action.taskId) {
    throw new Error("Die Hauptaktion braucht ein Ziel oder eine Aufgabe.");
  }

  return {
    sections: [...AREA_SECTIONS],
    title: content.title,
    sentence: content.sentence,
    backHref: content.backHref ?? "/",
    backLabel: content.backLabel ?? "Konsole",
    cards: content.cards,
    action: content.action,
  };
}

/** Kartenindex der Reihe: an den Enden bleibt sie stehen, kein Umlauf. */
export function cardIndex(index: number, direction: number, count: number): number {
  if (count <= 0) return 0;
  const start = Number.isFinite(index) ? Math.trunc(index) : 0;
  const step = direction > 0 ? 1 : direction < 0 ? -1 : 0;
  return Math.min(count - 1, Math.max(0, start + step));
}

/** Tastatur links/rechts auf der Kartenreihe. */
export function cardIndexFromKey(index: number, key: string, count: number): number {
  return cardIndex(index, keyDirection(key), count);
}

/** Ein Wisch = eine Karte, egal wie weit er geht. */
export function cardIndexFromDrag(
  index: number,
  deltaX: number,
  width: number,
  count: number,
): number {
  return cardIndex(index, swipeStep(deltaX, width), count);
}
