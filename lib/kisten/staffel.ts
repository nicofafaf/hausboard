/**
 * Kistenstaffel: fünf Kisten mit eigenem Charakter, eigenen Gewichten und
 * eigener Zieh-Animation. Reine Regeln ohne Datenbank, damit Oberfläche,
 * Server und Tests dieselben Werte sehen.
 *
 * Die Stufen selbst kommen aus dem Wochenpack (`STAGE_ORDER`). Die Kisten
 * staffeln die Chancen: billig heißt sicher und einfach, teuer heißt großes
 * Risiko und dafür die Chance auf Festessen oder Goldstück.
 */
import {
  REEL_SIZE,
  REEL_STOP_INDEX,
  STAGE_BY_ID,
  STAGE_ORDER,
  classifyStage,
  type DrawRecipe,
  type ReelEntry,
  type StageId,
} from "../wochenpack/stages";
import { fitRecipe, hasLeftoverMatch, type FoodPerson } from "../wochenpack/preferences";

export const CHEST_ORDER = ["nachttisch", "alltag", "feierabend", "festtag", "gold"] as const;
export type ChestId = (typeof CHEST_ORDER)[number];

export type ChestMaterial = "matt" | "messing" | "poliert";

export interface ChestDefinition {
  id: ChestId;
  order: number;
  label: string;
  /** Preis in Talern. 0 bei der Alltagskiste, die einmal pro Woche gratis ist. */
  price: number;
  /** Einmal pro Kalenderwoche gratis; danach gilt `followPrice`. */
  freePerWeek: boolean;
  /** Preis nach dem Gratis-Zug; null, wenn die Kiste immer gleich viel kostet. */
  followPrice: number | null;
  /** Kurzer Charakter in einem Satz. */
  character: string;
  /** Was die Kiste für die Woche bringt. */
  target: string;
  material: ChestMaterial;
  materialWord: string;
  /** Wie wahrscheinlich ein Highlight (Festessen oder Goldstück) ist. */
  highlightWord: "sehr selten" | "selten" | "mittel" | "hoch" | "sehr hoch";
  /** Anteile in Prozent, in der Reihenfolge von STAGE_ORDER. Summe 100. */
  weights: readonly [number, number, number, number, number];
}

export const CHESTS: readonly ChestDefinition[] = [
  {
    id: "nachttisch",
    order: 1,
    label: "Nachttischkiste",
    price: 10,
    freePerWeek: false,
    followPrice: null,
    character: "Kleine Küche aus Resten, Snack und schnellem Gericht.",
    target: "Schnell etwas auf den Tisch",
    material: "matt",
    materialWord: "Matter Ton und Leinen",
    highlightWord: "sehr selten",
    weights: [90, 8.8, 1, 0.15, 0.05],
  },
  {
    id: "alltag",
    order: 2,
    label: "Alltagskiste",
    price: 0,
    freePerWeek: true,
    followPrice: 15,
    character: "Sieben Gerichte für die Woche, einfache Küche.",
    target: "Einfache Küche für die Woche",
    material: "matt",
    materialWord: "Matter Ton mit Messingbeschlag",
    highlightWord: "selten",
    weights: [79.9, 16, 3.2, 0.64, 0.26],
  },
  {
    id: "feierabend",
    order: 3,
    label: "Feierabendkiste",
    price: 25,
    freePerWeek: false,
    followPrice: null,
    character: "Schnell nach der Arbeit, solide Gerichte.",
    target: "Solide Gerichte nach der Arbeit",
    material: "messing",
    materialWord: "Gebürstetes Messing",
    highlightWord: "mittel",
    weights: [55, 33, 9, 2.6, 0.4],
  },
  {
    id: "festtag",
    order: 4,
    label: "Festtagskiste",
    price: 80,
    freePerWeek: false,
    followPrice: null,
    character: "Festessen und Goldstücke für besondere Tage.",
    target: "Festessen und Goldstücke",
    material: "messing",
    materialWord: "Messing mit Goldkante",
    highlightWord: "hoch",
    weights: [0, 45, 38, 13, 4],
  },
  {
    id: "gold",
    order: 5,
    label: "Goldene Kiste",
    price: 150,
    freePerWeek: false,
    followPrice: null,
    character: "Fast nur Festessen und Goldstücke.",
    target: "Fast nur Festessen und Goldstücke",
    material: "poliert",
    materialWord: "Poliertes Gold",
    highlightWord: "sehr hoch",
    weights: [0, 3, 12, 48, 37],
  },
];

export const CHEST_BY_ID = Object.fromEntries(
  CHESTS.map((chest) => [chest.id, chest]),
) as Record<ChestId, ChestDefinition>;

export const HIGHLIGHT_STAGES: readonly StageId[] = ["festessen", "gold"];

export function isChestId(value: unknown): value is ChestId {
  return typeof value === "string" && (CHEST_ORDER as readonly string[]).includes(value);
}

/** Anteil eines Highlights (Festessen oder Goldstück) in Prozent. */
export function highlightChancePercent(chestId: ChestId): number {
  const chest = CHEST_BY_ID[chestId];
  return HIGHLIGHT_STAGES.reduce(
    (sum, stage) => sum + chest.weights[STAGE_ORDER.indexOf(stage)],
    0,
  );
}

/** Preis eines Zuges. Die Alltagskiste ist einmal pro Woche gratis. */
export function chestPrice(chestId: ChestId, freeAlltagUsedThisWeek: boolean): number {
  const chest = CHEST_BY_ID[chestId];
  if (chest.freePerWeek && !freeAlltagUsedThisWeek) return 0;
  if (chest.freePerWeek) return chest.followPrice ?? 0;
  return chest.price;
}

export function priceLabel(chestId: ChestId, freeAlltagUsedThisWeek = false): string {
  const chest = CHEST_BY_ID[chestId];
  if (chest.freePerWeek) {
    return freeAlltagUsedThisWeek ? `${chest.followPrice} Taler` : `Gratis · danach ${chest.followPrice} Taler`;
  }
  return `${chest.price} Taler`;
}

/** Kiste erscheint und öffnet sich (gleiche Dauer für alle Stufen). */
export const OPEN_MS = 600;
/** Kurzer Stopp, bevor die Ergebniskarte aufklappt. */
export const STOP_HOLD_MS = 300;

/** Dauer des Bands in ms; zusammen mit Öffnen und Stopp bleibt der Zug
 *  normal bei 1,5–2 s, besonders bei 2,5–3 s, Festessen/Gold bei 4–5 s. */
export const REEL_DURATION_MS: Record<StageId, number> = {
  alltag: 750,
  beliebt: 1000,
  besonders: 1850,
  festessen: 3150,
  gold: 3800,
};

export function reelDurationFor(stage: StageId): number {
  return REEL_DURATION_MS[stage];
}

/** Gesamtdauer eines Zugs vom Tipp bis zum Ergebnis. */
export function drawDurationFor(stage: StageId): number {
  return OPEN_MS + REEL_DURATION_MS[stage] + STOP_HOLD_MS;
}

/** Seltene Treffer: Band wird langsamer, Ton tiefer, Bild dunkler. */
export function isRareStage(stage: StageId): boolean {
  return STAGE_BY_ID[stage].order >= 3;
}

export function stageWord(stage: StageId): string {
  return STAGE_BY_ID[stage].word;
}

// --- Klang je Kiste ---------------------------------------------------------

export interface SoundNote {
  freq: number;
  at: number;
  ms: number;
}

export interface ChestSound {
  type: OscillatorType;
  gain: number;
  notes: SoundNote[];
}

export interface ChestSoundSet {
  /** Beim Öffnen des Deckels. */
  open: ChestSound;
  /** Beim Stopp: das Gericht liegt im Licht. */
  stop: ChestSound;
}

/**
 * Eigener Klang je Kiste: Klopfen, Messington, tiefer Ton, langer Ausklang.
 * Alles wird mit Web Audio erzeugt, keine Dateien, keine Lizenz.
 */
export const CHEST_SOUNDS: Record<ChestId, ChestSoundSet> = {
  // Nachttischkiste: weiches Klopfen auf Holz, danach ein leiser Ton.
  nachttisch: {
    open: {
      type: "triangle",
      gain: 0.05,
      notes: [
        { freq: 190, at: 0, ms: 45 },
        { freq: 170, at: 0.09, ms: 50 },
        { freq: 150, at: 0.18, ms: 60 },
      ],
    },
    stop: {
      type: "triangle",
      gain: 0.045,
      notes: [
        { freq: 330, at: 0, ms: 110 },
        { freq: 392, at: 0.11, ms: 140 },
      ],
    },
  },
  // Alltagskiste: ein klarer Messington.
  alltag: {
    open: {
      type: "sine",
      gain: 0.05,
      notes: [{ freq: 392, at: 0, ms: 130 }],
    },
    stop: {
      type: "sine",
      gain: 0.05,
      notes: [
        { freq: 392, at: 0, ms: 120 },
        { freq: 523.25, at: 0.12, ms: 190 },
      ],
    },
  },
  // Feierabendkiste: zwei Messingtöne, ruhig und rund.
  feierabend: {
    open: {
      type: "sine",
      gain: 0.05,
      notes: [
        { freq: 440, at: 0, ms: 140 },
        { freq: 554.37, at: 0.13, ms: 170 },
      ],
    },
    stop: {
      type: "sine",
      gain: 0.05,
      notes: [
        { freq: 440, at: 0, ms: 130 },
        { freq: 554.37, at: 0.12, ms: 160 },
        { freq: 659.25, at: 0.26, ms: 240 },
      ],
    },
  },
  // Festtagskiste: voller Messingklang mit vier Tönen.
  festtag: {
    open: {
      type: "sine",
      gain: 0.05,
      notes: [
        { freq: 392, at: 0, ms: 150 },
        { freq: 493.88, at: 0.11, ms: 170 },
        { freq: 587.33, at: 0.24, ms: 220 },
      ],
    },
    stop: {
      type: "sine",
      gain: 0.05,
      notes: [
        { freq: 392, at: 0, ms: 150 },
        { freq: 493.88, at: 0.12, ms: 170 },
        { freq: 587.33, at: 0.25, ms: 220 },
        { freq: 783.99, at: 0.4, ms: 420 },
      ],
    },
  },
  // Goldene Kiste: tiefer Ton mit langem Ausklang.
  gold: {
    open: {
      type: "sine",
      gain: 0.06,
      notes: [
        { freq: 98, at: 0, ms: 260 },
        { freq: 146.83, at: 0.18, ms: 360 },
        { freq: 587.33, at: 0.34, ms: 520 },
      ],
    },
    stop: {
      type: "sine",
      gain: 0.06,
      notes: [
        { freq: 98, at: 0, ms: 300 },
        { freq: 196, at: 0.16, ms: 420 },
        { freq: 587.33, at: 0.32, ms: 560 },
        { freq: 783.99, at: 0.54, ms: 900 },
      ],
    },
  },
};

export function chestSoundLengthMs(sound: ChestSound): number {
  return sound.notes.reduce((max, note) => Math.max(max, note.at * 1000 + note.ms), 0);
}

// --- Ziehen -----------------------------------------------------------------

export interface KistenDrawOptions {
  people?: readonly FoodPerson[];
  historyIds?: readonly string[];
  skipIds?: readonly string[];
}

export interface KistenDrawn {
  recipe: DrawRecipe;
  stage: StageId;
  fitNote: string | null;
}

function pickStage(
  random: () => number,
  weights: readonly number[],
  available: readonly StageId[],
): StageId {
  const total = available.reduce((sum, stage) => sum + weights[STAGE_ORDER.indexOf(stage)], 0);
  if (total <= 0) return available[0] ?? "alltag";
  let roll = random() * total;
  for (const stage of available) {
    roll -= weights[STAGE_ORDER.indexOf(stage)];
    if (roll < 0) return stage;
  }
  return available[available.length - 1] ?? "alltag";
}


/**
 * Zieht genau ein Gericht für eine Kiste. Allergien sperren hart. Abneigungen
 * werden erst gelockert, wenn die Stufe sonst leer bliebe. Ältere Gerichte
 * kommen nur dran, wenn frische fehlen.
 */
export function drawKistenDish(
  recipes: readonly DrawRecipe[],
  chestId: ChestId,
  random: () => number = Math.random,
  options: KistenDrawOptions = {},
): KistenDrawn {
  const chest = CHEST_BY_ID[chestId];
  const skip = new Set(options.skipIds ?? []);
  const history = new Set(options.historyIds ?? []);
  const people = options.people ?? [];
  const leftovers = (options as { leftovers?: readonly string[] }).leftovers ?? [];

  type Entry = { recipe: DrawRecipe; fit: ReturnType<typeof fitRecipe>; fresh: boolean; liked: boolean };
  const pools = new Map<StageId, Entry[]>();
  for (const stage of STAGE_ORDER) pools.set(stage, []);

  for (const recipe of recipes) {
    if (skip.has(recipe.id)) continue;
    const fit =
      people.length === 0
        ? { allergyHits: [], dislikeHits: [], dislikePersons: [], note: null }
        : fitRecipe((recipe.ingredients ?? []).map((entry) => entry.name), people);
    if (fit.allergyHits.length > 0) continue;
    const stage = classifyStage(recipe);
    pools.get(stage)!.push({
      recipe,
      fit,
      fresh: !history.has(recipe.id),
      liked: fit.dislikePersons.length < 2,
    });
  }

  const hasAny = (stage: StageId) => (pools.get(stage)?.length ?? 0) > 0;
  const weighted = STAGE_ORDER.filter(
    (stage) => chest.weights[STAGE_ORDER.indexOf(stage)] > 0 && hasAny(stage),
  );
  // Notfall: Wenn die Speisekarte nur Gerichte anderer Stufen hat, wird
  // trotzdem gezogen statt abzubrechen.
  const candidates = weighted.length > 0 ? weighted : STAGE_ORDER.filter(hasAny);
  if (candidates.length === 0) throw new Error("Zu wenige passende Gerichte.");
  const stage = pickStage(random, chest.weights, candidates);

  const entries = pools.get(stage)!;
  const pick = (tier: Entry[]): DrawRecipe | null => {
    if (tier.length === 0) return null;
    const weights = tier.map((entry) =>
      leftovers.length > 0 && hasLeftoverMatch(entry.recipe, leftovers) ? 4 : 1,
    );
    const total = weights.reduce((sum, value) => sum + value, 0);
    let roll = random() * total;
    let index = 0;
    for (; index < tier.length - 1; index += 1) {
      roll -= weights[index];
      if (roll < 0) break;
    }
    const [picked] = tier.splice(index, 1);
    return picked?.recipe ?? null;
  };
  const tiers: Entry[][] = [
    entries.filter((entry) => entry.fresh && entry.liked),
    entries.filter((entry) => entry.fresh),
    entries.filter((entry) => entry.liked),
    entries,
  ];
  let recipe: DrawRecipe | null = null;
  for (const tier of tiers) {
    recipe = pick(tier);
    if (recipe) break;
  }
  if (!recipe) throw new Error("Zu wenige passende Gerichte.");
  const fit = fitRecipe((recipe.ingredients ?? []).map((entry) => entry.name), people);
  return { recipe, stage, fitNote: fit.note };
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * Baut die 40 sichtbaren Bandfelder. Alle sind echte Gerichte, das Ziel steht
 * an der Stopp-Position. Die Füllung folgt den Gewichten der Kiste.
 */
export function buildKistenReel(
  recipes: readonly DrawRecipe[],
  target: KistenDrawn,
  chestId: ChestId,
  random: () => number = Math.random,
): ReelEntry[] {
  const chest = CHEST_BY_ID[chestId];
  const byStage = new Map<StageId, DrawRecipe[]>();
  for (const stage of STAGE_ORDER) byStage.set(stage, []);
  for (const recipe of recipes) {
    if (recipe.id === target.recipe.id) continue;
    byStage.get(classifyStage(recipe))!.push(recipe);
  }
  for (const stage of STAGE_ORDER) {
    byStage.set(stage, shuffle(byStage.get(stage)!, random));
  }
  const all = shuffle(
    recipes.filter((recipe) => recipe.id !== target.recipe.id),
    random,
  );
  let fallback = 0;
  const weighted = STAGE_ORDER.filter(
    (stage) => chest.weights[STAGE_ORDER.indexOf(stage)] > 0,
  );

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
    let stage = pickStage(random, chest.weights, weighted);
    let recipe = byStage.get(stage)!.pop();
    if (!recipe) {
      for (const candidate of [...weighted, ...STAGE_ORDER]) {
        recipe = byStage.get(candidate)!.pop();
        if (recipe) {
          stage = candidate;
          break;
        }
      }
    }
    if (!recipe) {
      recipe = all.length > 0 ? all[fallback % all.length] : target.recipe;
      fallback += 1;
      stage = classifyStage(recipe);
    }
    entries.push({
      id: recipe.id,
      name: recipe.name,
      timeMinutes: recipe.timeMinutes,
      stage,
    });
  }
  return entries;
}

/** Kurzer Text für die offene Chance auf der Karte. */
export function probabilityRows(chestId: ChestId): { stage: StageId; word: string; percent: number }[] {
  const chest = CHEST_BY_ID[chestId];
  return STAGE_ORDER.map((stage, index) => ({
    stage,
    word: STAGE_BY_ID[stage].word,
    percent: chest.weights[index],
  }));
}
