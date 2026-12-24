/**
 * Kartenwert und Zustand einer Pack-Karte. Reine Anzeige-Regeln: sie ändern
 * keine Belohnungen, Taler oder Züge. 1 Punkt bleibt 2 Taler.
 */
import { TALER_PER_POINT } from "@/lib/taler/rules";
import type { PackTier } from "./tiers";

export type CardState = "neu" | "gesperrt" | "doppelt";

/** Punktwert einer Karte nach ihrer Stufe. */
export const PACK_TIER_POINTS: Record<PackTier, number> = {
  bronze: 1,
  silber: 2,
  gold: 4,
  prisma: 8,
};

export const CARD_STATE_LABEL: Record<CardState, string> = {
  neu: "Neu",
  gesperrt: "Gesperrt",
  doppelt: "Doppelt",
};

export function cardStateOf(
  card: { isNew: boolean; duplicate: boolean; locked?: boolean },
  locked?: boolean,
): CardState {
  if (locked ?? card.locked) return "gesperrt";
  if (card.duplicate) return "doppelt";
  return "neu";
}

export function cardPoints(tier: PackTier, state: CardState = "neu"): number {
  if (state === "gesperrt") return 0;
  return PACK_TIER_POINTS[tier] ?? 1;
}

export function cardTaler(tier: PackTier, state: CardState = "neu"): number {
  return cardPoints(tier, state) * TALER_PER_POINT;
}

export function packTotal(cards: ReadonlyArray<{ tier: PackTier; state: CardState }>): {
  points: number;
  taler: number;
} {
  const points = cards.reduce((sum, card) => sum + cardPoints(card.tier, card.state), 0);
  return { points, taler: points * TALER_PER_POINT };
}
