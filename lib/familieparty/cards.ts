/**
 * Zugriff auf den 30er-Kartensatz aus `lib/familieparty/design.ts`.
 *
 * Die Karten sind reine Anzeige-Daten: Das Spiel entscheidet nichts über sie,
 * sie hängen an keinem Spielzustand. `minigameCardByTitle` verbindet eine
 * laufende Minispiel-Überschrift mit der passenden Karte, weil das öffentliche
 * Spielzustands-Objekt keine Karten-Id kennt (nur `title`).
 */
import {
  FP_CARDS,
  FP_CARD_TYPES,
  FP_SHOP_ITEMS,
  fpCardAsset,
  fpQuarterAsset,
  fpShopAsset,
  type FamiliePartyCard,
  type FamiliePartyCardType,
} from "./design";

export type { FamiliePartyCard, FamiliePartyCardType };

export const ALL_CARDS: readonly FamiliePartyCard[] = FP_CARDS;

const cardsById = new Map(FP_CARDS.map((card) => [card.id, card]));

export function cardById(id: string): FamiliePartyCard | null {
  return cardsById.get(id) ?? null;
}

export function cardImage(id: string): string {
  return fpCardAsset(id);
}

export function shopIcon(id: string): string {
  return fpShopAsset(id);
}

export function quarterImage(id: string): string {
  return fpQuarterAsset(id);
}

export function cardTypeLabel(type: FamiliePartyCardType): string {
  return FP_CARD_TYPES[type].label;
}

/** Wertzeile: belegte Zahl oder bewusst keiner. */
export function cardValueLabel(card: FamiliePartyCard): string {
  if (card.type === "schluessel") return "1 Schlüssel";
  if (card.taler !== null) return `${card.taler} Taler`;
  return "kein Talerwert";
}

/** Kleiner Satz für die Wertzeile im Screenreader. */
export function cardAriaLabel(card: FamiliePartyCard): string {
  return `${cardTypeLabel(card.type)}: ${card.name}. ${card.effect} ${cardValueLabel(card)}.`;
}

const cardsByTitle = new Map(FP_CARDS.map((card) => [card.name.toLocaleLowerCase("de"), card]));

export function minigameCardByTitle(title: string | null | undefined): FamiliePartyCard | null {
  if (!title) return null;
  return cardsByTitle.get(title.toLocaleLowerCase("de")) ?? null;
}

export function shopItemName(id: string): string {
  return FP_SHOP_ITEMS.find((item) => item.id === id)?.name ?? id;
}

export function shopItemEffect(id: string): string {
  return FP_SHOP_ITEMS.find((item) => item.id === id)?.effect ?? "";
}
