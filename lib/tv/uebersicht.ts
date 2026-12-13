/**
 * Übersicht am TV: welche Kachel ist groß? Der Stand liegt im Speicher,
 * denn er gilt nur für den laufenden Abend. Nach 30 Minuten Ruhe zeigt
 * der TV wieder die ganze Übersicht.
 */
export const TV_KACHELN = ["essen", "haushalt", "muell", "spiele", "uhr"] as const;
export type TvKachel = (typeof TV_KACHELN)[number];

export const TV_KACHEL_LABEL: Record<TvKachel, string> = {
  essen: "Essen",
  haushalt: "Haushalt",
  muell: "Müll",
  spiele: "Spiele",
  uhr: "Uhr",
};

export const TV_KACHEL_TTL_MS = 30 * 60 * 1000;

export interface TvKachelState {
  kachel: TvKachel | null;
  updatedAt: number;
}

const store = globalThis as typeof globalThis & { __tvKachel?: TvKachelState };

export function isTvKachel(value: unknown): value is TvKachel {
  return typeof value === "string" && (TV_KACHELN as readonly string[]).includes(value);
}

export function readTvKachel(now = Date.now()): TvKachelState {
  const state = store.__tvKachel;
  if (!state) return { kachel: null, updatedAt: 0 };
  if (now - state.updatedAt > TV_KACHEL_TTL_MS) return { kachel: null, updatedAt: 0 };
  return state;
}

export function setTvKachel(kachel: TvKachel | null, now = Date.now()): TvKachelState {
  const state = { kachel, updatedAt: now };
  store.__tvKachel = state;
  return state;
}
