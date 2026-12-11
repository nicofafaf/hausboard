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
  { id: "alltag", word: "Alltag", color: "#4a7fb5", order: 1 },
  { id: "beliebt", word: "Beliebt", color: "#8a63c9", order: 2 },
  { id: "besonders", word: "Besonders", color: "#c4477f", order: 3 },
  { id: "festessen", word: "Festessen", color: "#b3382f", order: 4 },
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
}

export interface DrawnCard {
  recipe: DrawRecipe;
  stage: StageId;
  drawIndex: number;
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
export function classifyStage(recipe: DrawRecipe): StageId {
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

function pickStage(random: () => number, boxId: BoxId): StageId {
  const weights = STAGE_WEIGHTS[boxId];
  let roll = random() * 100;
  for (let index = 0; index < STAGE_ORDER.length; index += 1) {
    roll -= weights[index];
    if (roll < 0) return STAGE_ORDER[index];
  }
  return STAGE_ORDER[0];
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
): DrawnCard[] {
  if (recipes.length < count) throw new Error(`Zu wenige Gerichte: ${recipes.length}`);
  const history = new Set(historyIds);
  const fresh = new Map<StageId, DrawRecipe[]>();
  const old = new Map<StageId, DrawRecipe[]>();
  for (const stage of STAGE_ORDER) {
    fresh.set(stage, []);
    old.set(stage, []);
  }
  for (const recipe of recipes) {
    const stage = classifyStage(recipe);
    (history.has(recipe.id) ? old : fresh).get(stage)!.push(recipe);
  }
  for (const stage of STAGE_ORDER) {
    fresh.set(stage, shuffle(fresh.get(stage)!, random));
    old.set(stage, shuffle(old.get(stage)!, random));
  }

  const result: DrawnCard[] = [];
  for (let drawIndex = 0; drawIndex < count; drawIndex += 1) {
    let stage = pickStage(random, boxId);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if ((fresh.get(stage)?.length ?? 0) + (old.get(stage)?.length ?? 0) > 0) break;
      stage = pickStage(random, boxId);
    }
    if ((fresh.get(stage)?.length ?? 0) + (old.get(stage)?.length ?? 0) === 0) {
      stage = stagesForBox(boxId).find(
        (candidate) => (fresh.get(candidate)?.length ?? 0) + (old.get(candidate)?.length ?? 0) > 0,
      ) as StageId;
    }
    const recipe = fresh.get(stage)?.pop() ?? old.get(stage)?.pop();
    if (!recipe) throw new Error("Zu wenige verschiedene Gerichte.");
    result.push({ recipe, stage, drawIndex });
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
