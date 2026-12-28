import { fitRecipe, hasLeftoverMatch, type FoodPerson } from "./preferences";

export const STAGE_ORDER = ["alltag", "beliebt", "besonders", "festessen", "gold"] as const;
export type StageId = (typeof STAGE_ORDER)[number];
export type BoxId = "alltag" | "feierabend" | "festtag";

export interface StageDefinition {
  id: StageId;
  word: string;
  color: string;
  order: number;
}

export const STAGES: StageDefinition[] = [
  { id: "alltag", word: "Alltag", color: "#c9a227", order: 1 },
  { id: "beliebt", word: "Beliebt", color: "#c9a227", order: 2 },
  { id: "besonders", word: "Besonders", color: "#c9a227", order: 3 },
  { id: "festessen", word: "Festessen", color: "#9aa3ad", order: 4 },
  { id: "gold", word: "Goldstück", color: "#c9a227", order: 5 },
];

export const STAGE_BY_ID: Record<StageId, StageDefinition> = Object.fromEntries(
  STAGES.map((stage) => [stage.id, stage]),
) as Record<StageId, StageDefinition>;

/// Die fünf Anteile in Prozent, in der Reihenfolge von STAGE_ORDER.
export const STAGE_WEIGHTS: Record<BoxId, readonly [number, number, number, number, number]> = {
  alltag: [79.9, 16.0, 3.2, 0.64, 0.26],
  feierabend: [55, 33, 9, 2.6, 0.4],
  festtag: [0, 45, 38, 13, 4],
};

export interface BoxDefinition {
  id: BoxId;
  label: string;
  price: number;
  draws: number;
  target: string;
  available: boolean;
}

/// Alle drei Kisten stehen im Modell und sind ab Runde B spielbar.
export const BOXES: BoxDefinition[] = [
  {
    id: "alltag",
    label: "Alltagskiste",
    price: 0,
    draws: 7,
    target: "Sieben Gerichte für die Woche",
    available: true,
  },
  {
    id: "feierabend",
    label: "Feierabendkiste",
    price: 25,
    draws: 7,
    target: "Schnell nach der Arbeit",
    available: true,
  },
  {
    id: "festtag",
    label: "Festtagskiste",
    price: 80,
    draws: 7,
    target: "Festessen und Goldstücke",
    available: true,
  },
];

export interface DrawRecipe {
  id: string;
  name: string;
  box: number;
  group: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  /// Nur für Filter und Resteküche; fehlt in alten Tests absichtlich.
  ingredients?: { name: string }[];
}

export interface DrawnCard {
  recipe: DrawRecipe;
  stage: StageId;
  drawIndex: number;
  fitNote?: string | null;
}

export interface DrawOptions {
  people?: readonly FoodPerson[];
  timeBudget?: number | null;
  leftovers?: readonly string[];
  skipIds?: readonly string[];
  minStage?: StageId | null;
}

export interface ReelEntry {
  id: string;
  name: string;
  timeMinutes: number | null;
  stage: StageId;
}

export const REEL_SIZE = 40;
export const REEL_STOP_INDEX = 33;

function timeScore(minutes: number | null): number {
  if (minutes === null) return 2;
  if (minutes <= 15) return 0;
  if (minutes <= 25) return 1;
  if (minutes <= 35) return 2;
  if (minutes <= 50) return 3;
  if (minutes <= 75) return 4;
  return 5;
}

function costScore(cents: number | null): number {
  if (cents === null) return 2;
  if (cents < 100) return 0;
  if (cents < 180) return 1;
  if (cents < 250) return 2;
  if (cents < 350) return 3;
  if (cents < 500) return 4;
  return 5;
}

/**
 * Ordnet ein Gericht nur aus vorhandenen Feldern zu. Teure, lange und
 * festliche Gerichte steigen; schnelle, günstige Alltagsküche bleibt unten.
 */
const STAGE_CACHE = new WeakMap<DrawRecipe, StageId>();
const FIT_CACHE = new WeakMap<DrawRecipe, Map<string, ReturnType<typeof fitRecipe>>>();

export function classifyStage(recipe: DrawRecipe): StageId {
  const cached = STAGE_CACHE.get(recipe);
  if (cached) return cached;
  const computed = classifyStageUncached(recipe);
  STAGE_CACHE.set(recipe, computed);
  return computed;
}

function classifyStageUncached(recipe: DrawRecipe): StageId {
  const tags = recipe.tags.toLowerCase();
  const group = recipe.group.toLowerCase();
  let score = timeScore(recipe.timeMinutes) + costScore(recipe.costCents);

  if (tags.includes("sonntag")) score += 2;
  if (tags.includes("2t")) score += 1;
  if (tags.includes("keto")) score += 1;
  if (tags.includes("schonkost")) score += 1;
  if (/gans|ente|wild|braten/.test(group)) score += 3;
  else if (/grill|raclette|fest/.test(group)) score += 1;
  else if (/dessert|kuchen/.test(group)) score += 1;
  if (recipe.box === 5) score += 2;
  else if (recipe.box === 6) score += 1;

  if (score >= 12) return "gold";
  if (score >= 8) return "festessen";
  if (score >= 6) return "besonders";
  if (score >= 4) return "beliebt";
  return "alltag";
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function stagesForBox(boxId: BoxId): StageId[] {
  return STAGE_ORDER.filter((_, index) => STAGE_WEIGHTS[boxId][index] > 0);
}

function pickStage(
  random: () => number,
  boxId: BoxId,
  available: readonly StageId[] = stagesForBox(boxId),
): StageId {
  const weights = STAGE_WEIGHTS[boxId];
  const total = available.reduce((sum, stage) => sum + weights[STAGE_ORDER.indexOf(stage)], 0);
  if (total <= 0) return available[0] ?? STAGE_ORDER[0];
  let roll = random() * total;
  for (const stage of available) {
    roll -= weights[STAGE_ORDER.indexOf(stage)];
    if (roll < 0) return stage;
  }
  return available[available.length - 1] ?? STAGE_ORDER[0];
}

type DrawPool = {
  recipe: DrawRecipe;
  fit: ReturnType<typeof fitRecipe>;
};

type StagePools = {
  strictFresh: DrawPool[];
  strictOld: DrawPool[];
  looseFresh: DrawPool[];
  looseOld: DrawPool[];
};

const EMPTY_FIT: ReturnType<typeof fitRecipe> = {
  allergyHits: [],
  dislikeHits: [],
  dislikePersons: [],
  note: null,
};

function takeFromPool(
  pool: DrawPool[],
  leftovers: readonly string[],
  random: () => number,
): DrawPool | null {
  if (pool.length === 0) return null;
  if (leftovers.length === 0) {
    const [entry] = pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1);
    return entry ?? null;
  }
  const weights = pool.map((entry) => (hasLeftoverMatch(entry.recipe, leftovers) ? 4 : 1));
  const total = weights.reduce((sum, value) => sum + value, 0);
  let roll = random() * total;
  let index = 0;
  for (; index < pool.length - 1; index += 1) {
    roll -= weights[index];
    if (roll < 0) break;
  }
  const [entry] = pool.splice(index, 1);
  return entry ?? null;
}

/**
 * Zieht sieben verschiedene Gerichte. Die Stufe wird gewichtet, das Gericht
 * innerhalb der Stufe zufällig. Bereits gekochte Gerichte kommen nur dran,
 * wenn die Stufe sonst leer wäre.
 */
export function drawPack(
  recipes: readonly DrawRecipe[],
  boxId: BoxId = "alltag",
  random: () => number = Math.random,
  historyIds: readonly string[] = [],
  count = 7,
  options: DrawOptions = {},
): DrawnCard[] {
  const history = new Set(historyIds);
  const skip = new Set(options.skipIds ?? []);
  const people = options.people ?? [];
  const leftovers = options.leftovers ?? [];
  const minOrder = options.minStage ? STAGE_BY_ID[options.minStage].order : 0;
  const pools = new Map<StageId, StagePools>();
  for (const stage of STAGE_ORDER) {
    pools.set(stage, { strictFresh: [], strictOld: [], looseFresh: [], looseOld: [] });
  }
  const fitKey =
    people.length === 0
      ? ""
      : JSON.stringify(people.map((person) => [person.id, person.name, person.allergies, person.dislikes]));

  for (const recipe of recipes) {
    if (skip.has(recipe.id)) continue;
    const stage = classifyStage(recipe);
    if (STAGE_BY_ID[stage].order < minOrder) continue;
    if (
      options.timeBudget !== null &&
      options.timeBudget !== undefined &&
      (recipe.timeMinutes === null || recipe.timeMinutes > options.timeBudget)
    ) {
      continue;
    }
    let fit: ReturnType<typeof fitRecipe> = EMPTY_FIT;
    if (people.length > 0) {
      let byPeople = FIT_CACHE.get(recipe);
      if (!byPeople) {
        byPeople = new Map();
        FIT_CACHE.set(recipe, byPeople);
      }
      const cachedFit = byPeople.get(fitKey);
      if (cachedFit) {
        fit = cachedFit;
      } else {
        fit = fitRecipe((recipe.ingredients ?? []).map((entry) => entry.name), people);
        byPeople.set(fitKey, fit);
      }
    }
    if (fit.allergyHits.length > 0) continue;
    const pool = pools.get(stage)!;
    const fresh = !history.has(recipe.id);
    const entry: DrawPool = { recipe, fit };
    if (fit.dislikePersons.length >= 2) {
      (fresh ? pool.looseFresh : pool.looseOld).push(entry);
    } else {
      (fresh ? pool.strictFresh : pool.strictOld).push(entry);
    }
  }

  const available = () =>
    stagesForBox(boxId).filter((stage) => {
      const pool = pools.get(stage);
      return Boolean(
        pool &&
          (pool.strictFresh.length > 0 ||
            pool.strictOld.length > 0 ||
            pool.looseFresh.length > 0 ||
            pool.looseOld.length > 0),
      );
    });

  const result: DrawnCard[] = [];
  for (let drawIndex = 0; drawIndex < count; drawIndex += 1) {
    const stages = available();
    if (stages.length === 0) throw new Error("Zu wenige passende Gerichte.");
    const stage = pickStage(random, boxId, stages);
    const pool = pools.get(stage)!;
    const chosenPool =
      pool.strictFresh.length > 0
        ? pool.strictFresh
        : pool.strictOld.length > 0
          ? pool.strictOld
          : pool.looseFresh.length > 0
            ? pool.looseFresh
            : pool.looseOld;
    const picked = takeFromPool(chosenPool, leftovers, random);
    if (!picked) throw new Error("Zu wenige verschiedene Gerichte.");
    result.push({
      recipe: picked.recipe,
      stage,
      drawIndex,
      fitNote: picked.fit.note,
    });
  }
  return result;
}

/**
 * Baut die 40 sichtbaren Reel-Felder. Alle sind echte Gerichte, das Ziel steht
 * an der Stopp-Position. Die Füllung folgt denselben Stufengewichten.
 */
export function buildReel(
  recipes: readonly DrawRecipe[],
  target: DrawnCard,
  random: () => number = Math.random,
  boxId: BoxId = "alltag",
): ReelEntry[] {
  const pools = new Map<StageId, DrawRecipe[]>();
  for (const stage of STAGE_ORDER) pools.set(stage, []);
  for (const recipe of recipes) {
    if (recipe.id === target.recipe.id) continue;
    pools.get(classifyStage(recipe))!.push(recipe);
  }
  for (const stage of STAGE_ORDER) {
    pools.set(stage, shuffle(pools.get(stage)!, random));
  }

  const entries: ReelEntry[] = [];
  for (let index = 0; index < REEL_SIZE; index += 1) {
    if (index === REEL_STOP_INDEX) {
      entries.push({
        id: target.recipe.id,
        name: target.recipe.name,
        timeMinutes: target.recipe.timeMinutes,
        stage: target.stage,
      });
      continue;
    }

    let stage = pickStage(random, boxId);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if (pools.get(stage)!.length > 0) break;
      stage = pickStage(random, boxId);
    }
    let recipe = pools.get(stage)!.pop();
    if (!recipe) {
      for (const candidate of stagesForBox(boxId)) {
        recipe = pools.get(candidate)!.pop();
        if (recipe) {
          stage = candidate;
          break;
        }
      }
    }
    if (!recipe) throw new Error("Zu wenige Gerichte für das Reel.");
    entries.push({
      id: recipe.id,
      name: recipe.name,
      timeMinutes: recipe.timeMinutes,
      stage,
    });
  }
  return entries;
}
