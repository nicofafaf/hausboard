import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  FAMILY_MINIGAME_IDS,
  familyMinigameTitle,
} from "./minigames/framework";
import { familyMinigameMeta } from "./minigames/catalog";
import type { FamilyMinigameForm, FamilyMinigameId } from "./minigames/types";

export const MAP_MINIGAME_ID = "wo-liegt-was" as const;
export type MapMinigameId = typeof MAP_MINIGAME_ID;
export type MinigamePoolId = FamilyMinigameId | MapMinigameId;

export type MinigameCategory =
  | "time"
  | "race"
  | "survival"
  | "estimate"
  | "memory"
  | "map";

export type MinigameSelectionMode = "ffa" | "team" | "duel";
export type MinigamePlayerCount = 2 | 3 | 4;

export interface MinigameCard {
  id: MinigamePoolId;
  title: string;
  category: MinigameCategory;
  form: FamilyMinigameForm | "map";
  duelCapable: boolean;
  teamCapable: boolean;
  minPlayers: number;
  maxPlayers: number;
  isMap: boolean;
}

export interface MinigameBagState {
  remaining: MinigamePoolId[];
  /** Bereits gewählte Spiele; werden erst nach Leerung neu gemischt. */
  used: MinigamePoolId[];
  lastCategory: MinigameCategory | null;
  mapUsed: boolean;
}

export interface MinigameOffer {
  bag: MinigameBagState;
  cards: MinigameCard[];
}

export interface MinigameDrawOptions {
  count?: number;
  playerCount?: MinigamePlayerCount;
  mode?: MinigameSelectionMode;
}

const MEMORY_IDS = new Set<MinigamePoolId>([
  "merkfolge",
  "sortieren",
  "gedaechtniswette",
  "gedaechtniswette-kurz",
]);

const DUEL_ONLY_IDS = new Set<MinigamePoolId>([
  "blitzduell",
  "duelltipp",
  "blindstopp",
  "blindstopp-fein",
  "blindstopp-grob",
]);

export const MAP_MINIGAME_CARD: MinigameCard = {
  id: MAP_MINIGAME_ID,
  title: "Wo liegt was?",
  category: "map",
  form: "map",
  duelCapable: false,
  teamCapable: false,
  minPlayers: 2,
  maxPlayers: 4,
  isMap: true,
};

export function minigameCategory(id: MinigamePoolId): MinigameCategory {
  if (id === MAP_MINIGAME_ID) return "map";
  if (MEMORY_IDS.has(id)) return "memory";
  const form = familyMinigameMeta(id).form;
  if (form === "race") return "race";
  if (form === "survival") return "survival";
  if (form === "estimate") return "estimate";
  return "time";
}

export function minigameCard(id: MinigamePoolId): MinigameCard {
  if (id === MAP_MINIGAME_ID) return MAP_MINIGAME_CARD;
  const meta = familyMinigameMeta(id);
  return {
    id,
    title: familyMinigameTitle(id),
    category: minigameCategory(id),
    form: meta.form,
    duelCapable: meta.duelCapable === true,
    teamCapable: true,
    minPlayers: 2,
    maxPlayers: 4,
    isMap: false,
  };
}

export function defaultMinigamePoolIds(): MinigamePoolId[] {
  return [...FAMILY_MINIGAME_IDS, MAP_MINIGAME_ID];
}

export function flagshipMinigameIds(): readonly FamilyMinigameId[] {
  return FAMILY_MINIGAME_ACTIVE_IDS;
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function createMinigameBag(
  poolIds: readonly MinigamePoolId[] = defaultMinigamePoolIds(),
  random: () => number = Math.random,
): MinigameBagState {
  const unique = [...new Set(poolIds)];
  const mapIncluded = unique.includes(MAP_MINIGAME_ID);
  const remaining = shuffle(
    unique.filter((id) => id !== MAP_MINIGAME_ID),
    random,
  );
  return {
    remaining: mapIncluded ? [MAP_MINIGAME_ID, ...remaining] : remaining,
    used: [],
    lastCategory: null,
    mapUsed: false,
  };
}

function refillBag(bag: MinigameBagState, random: () => number, count: number): MinigameBagState {
  if (bag.remaining.length >= count || bag.used.length === 0) return bag;
  const recycled = shuffle(bag.used.filter((id) => id !== MAP_MINIGAME_ID), random);
  return {
    ...bag,
    remaining: [...bag.remaining, ...recycled],
    used: [],
  };
}

function eligibleCards(
  ids: readonly MinigamePoolId[],
  options: MinigameDrawOptions,
): MinigameCard[] {
  const playerCount = options.playerCount ?? 4;
  const mode = options.mode ?? "ffa";
  if (mode === "team" && playerCount < 4) return [];
  return ids
    .map(minigameCard)
    .filter((card) => card.minPlayers <= playerCount && card.maxPlayers >= playerCount)
    .filter((card) => (mode === "duel" ? card.duelCapable && !card.isMap : true))
    .filter((card) => (mode === "team" ? card.teamCapable : true));
}

function chooseCards(
  candidates: readonly MinigameCard[],
  bag: MinigameBagState,
  random: () => number,
  count: number,
): MinigameCard[] {
  const chosen: MinigameCard[] = [];
  const chosenIds = new Set<string>();
  const chosenCategories = new Set<MinigameCategory>();

  while (chosen.length < count) {
    let pool = candidates.filter(
      (card) =>
        !chosenIds.has(card.id) &&
        !chosenCategories.has(card.category) &&
        card.category !== bag.lastCategory,
    );
    if (pool.length === 0) {
      // Kategorie-Mix ist weich: Zuerst die letzte Kategorie erlauben,
      // erst danach doppelte Kategorien im selben Angebot.
      pool = candidates.filter(
        (card) => !chosenIds.has(card.id) && !chosenCategories.has(card.category),
      );
    }
    if (pool.length === 0) {
      pool = candidates.filter((card) => !chosenIds.has(card.id));
    }
    if (pool.length === 0) break;
    const card = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    chosen.push(card);
    chosenIds.add(card.id);
    chosenCategories.add(card.category);
  }
  return chosen;
}

/**
 * Zieht bis zu drei Karten. Die Karten bleiben im Beutel, bis die Wahl
 * bestätigt wird; nur die Karte wird sofort entfernt, damit sie nicht
 * mehrfach angeboten wird.
 */
export function drawMinigameOffer(
  bag: MinigameBagState,
  random: () => number = Math.random,
  options: MinigameDrawOptions = {},
): MinigameOffer {
  const count = options.count ?? 3;
  if (count < 1 || count > 10) throw new Error("Kartenzahl muss zwischen 1 und 10 liegen.");
  let current = refillBag(bag, random, count);
  const availableIds = current.mapUsed
    ? current.remaining.filter((id) => id !== MAP_MINIGAME_ID)
    : current.remaining;
  const candidates = eligibleCards(availableIds, options);
  if (candidates.length === 0) return { bag: current, cards: [] };

  const cards = chooseCards(candidates, current, random, count);
  if (cards.some((card) => card.isMap)) {
    current = {
      ...current,
      remaining: current.remaining.filter((id) => id !== MAP_MINIGAME_ID),
      mapUsed: true,
    };
  }
  return { bag: current, cards };
}

/** Bestätigt genau eine Karte; die anderen bleiben im Beutel. */
export function commitMinigameChoice(
  bag: MinigameBagState,
  chosenId: MinigamePoolId,
): MinigameBagState {
  const card = minigameCard(chosenId);
  if (card.isMap) {
    if (!bag.mapUsed) throw new Error("Das Karten-Minispiel wurde nicht angeboten.");
    return {
      ...bag,
      lastCategory: card.category,
    };
  }
  if (!bag.remaining.includes(chosenId)) {
    throw new Error("Diese Karte liegt nicht mehr im Beutel.");
  }
  return {
    ...bag,
    remaining: bag.remaining.filter((id) => id !== chosenId),
    used: [...bag.used, chosenId],
    lastCategory: card.category,
  };
}

export function minigameBagSize(bag: MinigameBagState): number {
  return bag.remaining.length + bag.used.length;
}

export function cardsForPool(ids: readonly MinigamePoolId[] = defaultMinigamePoolIds()): MinigameCard[] {
  return ids.map(minigameCard);
}
