import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import { normalizeIngredientKey, categoryForIngredient } from "../wochenpack/recipes";
import { classifyStage, STAGE_ORDER, type DrawRecipe, type StageId } from "../wochenpack/stages";
import {
  CHEST_BY_ID,
  chestPrice,
  chestRequiresKey,
  drawKistenDish,
  drawMythicDish,
  isChestId,
  pickPrismVariant,
  type ChestId,
  type KistenDrawn,
} from "./staffel";
import { loadMythicKeyOverview, type MythicKeyOverview } from "../mythic/store";
import { WEEK_TROPHY_STATUS, type WeekShareStatus } from "../mythic/schluss";

export interface KistenIngredientView {
  name: string;
  quantity: string | null;
}

export interface KistenRecipeView {
  id: string;
  name: string;
  group: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  ingredients: KistenIngredientView[];
}

export interface KistenDrawView {
  id: string;
  chestId: ChestId;
  stage: StageId;
  pricePaid: number;
  variant: string | null;
  mythic: KistenRecipeView | null;
  personName: string | null;
  weekKey: string;
  drawnAt: string;
  recipe: KistenRecipeView;
}

export interface KistenOverview {
  balance: number;
  weekKey: string;
  freeAlltagUsed: boolean;
  latest: KistenDrawView | null;
  history: KistenDrawView[];
  /** Mythic-Schlüsselstand; fällt bei fehlender Datenquelle auf offen zurück. */
  mythicKeys: MythicKeyOverview;
}

export class KistenError extends Error {
  constructor(
    public readonly code: "chest" | "taler" | "recipes" | "key",
    message: string,
  ) {
    super(message);
    this.name = "KistenError";
  }
}

const RECIPE_SELECT = {
  id: true,
  box: true,
  group: true,
  name: true,
  timeMinutes: true,
  costCents: true,
  tags: true,
  ingredients: {
    orderBy: { sortOrder: "asc" as const },
    select: { name: true, amount: true, unit: true, quantityText: true, raw: true },
  },
};

const RECIPE_INCLUDE = {
  ingredients: { orderBy: { sortOrder: "asc" as const } },
};

const DRAW_INCLUDE = {
  recipe: { include: RECIPE_INCLUDE },
  mythicRecipe: { include: RECIPE_INCLUDE },
};

type RecipeRow = {
  id: string;
  name: string;
  group: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  ingredients: { name: string; quantityText?: string | null; amount?: number | null; unit?: string | null }[];
};

type DrawRow = {
  id: string;
  chestId: string;
  stage: string;
  pricePaid: number;
  variant?: string | null;
  weekKey: string;
  drawnAt: Date;
  drawnByPersonId?: string | null;
  recipe: RecipeRow;
  mythicRecipe?: RecipeRow | null;
};

function stageOf(value: string): StageId {
  return (STAGE_ORDER as readonly string[]).includes(value) ? (value as StageId) : "alltag";
}

function quantityOf(ingredient: { name: string; quantityText?: string | null; amount?: number | null; unit?: string | null }): string | null {
  if (ingredient.quantityText) return ingredient.quantityText;
  if (ingredient.amount != null) {
    return `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ""}`;
  }
  return null;
}

function toRecipeView(recipe: RecipeRow): KistenRecipeView {
  return {
    id: recipe.id,
    name: recipe.name,
    group: recipe.group,
    timeMinutes: recipe.timeMinutes,
    costCents: recipe.costCents,
    tags: recipe.tags,
    ingredients: recipe.ingredients.map((ingredient) => ({
      name: ingredient.name,
      quantity: quantityOf(ingredient),
    })),
  };
}

function personNameOf(personId: string | null | undefined, names?: Map<string, string>): string | null {
  if (!personId) return null;
  const known = names?.get(personId);
  if (known) return known;
  return personId.startsWith("tv:") ? "TV" : null;
}

function toView(row: DrawRow, names?: Map<string, string>): KistenDrawView {
  return {
    id: row.id,
    chestId: isChestId(row.chestId) ? row.chestId : "alltag",
    stage: stageOf(row.stage),
    pricePaid: row.pricePaid,
    variant: row.variant ?? null,
    mythic: row.mythicRecipe ? toRecipeView(row.mythicRecipe) : null,
    personName: personNameOf(row.drawnByPersonId, names),
    weekKey: row.weekKey,
    drawnAt: row.drawnAt.toISOString(),
    recipe: toRecipeView(row.recipe),
  };
}

export const KISTEN_HISTORY_LIMIT = 20;

function emptyMythicKeys(weekKey: string): MythicKeyOverview {
  const openShare: WeekShareStatus = {
    weekKey,
    state: "offen",
    granted: false,
    sentence: "Offen: Schlüsselstand nicht erreichbar.",
    residents: [],
    missing: ["Schlüsselstand nicht erreichbar"],
  };
  return {
    available: 0,
    used: 0,
    keys: [],
    weekShare: openShare,
    weekTrophy: WEEK_TROPHY_STATUS,
  };
}

export async function loadKistenOverview(weekKey: string = weekKeyOf(todayKey())): Promise<KistenOverview> {
  const mythicKeysPromise = loadMythicKeyOverview().catch(() => emptyMythicKeys(weekKey));
  const [account, freeCount, rows, mythicKeys, people] = await Promise.all([
    prisma.talerAccount.findUnique({ where: { id: "haushalt" } }),
    prisma.kistenDraw.count({ where: { chestId: "alltag", pricePaid: 0, weekKey } }),
    prisma.kistenDraw.findMany({
      orderBy: { drawnAt: "desc" },
      take: KISTEN_HISTORY_LIMIT,
      include: DRAW_INCLUDE,
    }),
    mythicKeysPromise,
    prisma.person.findMany({ select: { id: true, name: true } }).catch(() => [] as { id: string; name: string }[]),
  ]);
  const names = new Map(people.map((person) => [person.id, person.name]));
  const history = rows.map((row) => toView(row as DrawRow, names));
  return {
    balance: account?.balance ?? 0,
    weekKey,
    freeAlltagUsed: freeCount > 0,
    latest: history[0] ?? null,
    history,
    mythicKeys,
  };
}

export async function getKistenDraw(id: string): Promise<KistenDrawView | null> {
  const row = await prisma.kistenDraw.findUnique({ where: { id }, include: DRAW_INCLUDE });
  if (!row) return null;
  const people = await prisma.person.findMany({ select: { id: true, name: true } }).catch(() => [] as { id: string; name: string }[]);
  return toView(row as DrawRow, new Map(people.map((person) => [person.id, person.name])));
}

/**
 * Zieht genau ein Gericht aus einer Kiste und bucht den Preis ab.
 * Alles, was Taler kostet, wird in derselben Transaktion geprüft und gebucht;
 * die Gratis-Alltagskiste zählt nur einmal pro Kalenderwoche. Die
 * Regenbogen-Kiste bekommt eine Farbvariante. Die Mythic-Kiste kostet keine
 * Taler, verbraucht einen Mythic-Schlüssel und zieht garantiert Festessen
 * oder Goldstück plus ein mythisches Gericht mit eigener Krone; jeder solche
 * Zug kommt in die Hauschronik.
 */
export async function drawFromChest(input: {
  chestId: ChestId;
  personId: string | null;
  weekKey?: string;
  random?: () => number;
}): Promise<{ draw: KistenDrawView; balance: number; freeAlltagUsed: boolean }> {
  if (!isChestId(input.chestId)) throw new KistenError("chest", "Unbekannte Kiste.");
  const chest = CHEST_BY_ID[input.chestId];
  const weekKey = input.weekKey ?? weekKeyOf(todayKey());
  const keyChest = chestRequiresKey(input.chestId);

  const [recipeRows, people, recentRows] = await Promise.all([
    prisma.recipe.findMany({ select: RECIPE_SELECT }),
    prisma.person.findMany({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
      select: { id: true, name: true, allergies: true, dislikes: true },
    }),
    prisma.kistenDraw.findMany({
      orderBy: { drawnAt: "desc" },
      take: 40,
      select: { recipeId: true },
    }),
  ]);

  const recipes: DrawRecipe[] = (recipeRows as {
    id: string;
    box: number;
    group: string;
    name: string;
    timeMinutes: number | null;
    costCents: number | null;
    tags: string;
    ingredients: { name: string }[];
  }[]).map((row) => ({
    id: row.id,
    box: row.box,
    group: row.group,
    name: row.name,
    timeMinutes: row.timeMinutes,
    costCents: row.costCents,
    tags: row.tags,
    ingredients: row.ingredients.map((ingredient) => ({ name: ingredient.name })),
  }));

  const historyIds = recentRows.map((row) => row.recipeId);
  let drawn: KistenDrawn;
  let mythicDrawn: KistenDrawn | null = null;
  try {
    drawn = drawKistenDish(recipes, input.chestId, input.random, {
      people,
      historyIds,
    });
    if (keyChest) {
      mythicDrawn = drawMythicDish(recipes, input.random, {
        people,
        historyIds,
        skipIds: [drawn.recipe.id],
      });
    }
  } catch {
    throw new KistenError("recipes", "Kein passendes Gericht in dieser Kiste.");
  }
  const variant =
    input.chestId === "regenbogen" ? pickPrismVariant(input.random).id : null;

  const result = await prisma.$transaction(async (tx) => {
    if (keyChest) {
      const key = await tx.mythicKey.findFirst({
        where: { usedAt: null },
        orderBy: { grantedAt: "asc" },
      });
      if (!key) {
        throw new KistenError(
          "key",
          "Kein Mythic-Schlüssel. Der Schlüssel kommt aus einer Woche, in der alle drei ihren Anteil geschafft haben.",
        );
      }
      const created = await tx.kistenDraw.create({
        data: {
          chestId: input.chestId,
          recipeId: drawn.recipe.id,
          mythicRecipeId: mythicDrawn?.recipe.id ?? null,
          stage: drawn.stage,
          pricePaid: 0,
          variant: null,
          weekKey,
          drawnByPersonId: input.personId,
        },
        include: DRAW_INCLUDE,
      });
      await tx.mythicKey.update({
        where: { id: key.id },
        data: { usedAt: created.drawnAt, usedOnDrawId: created.id },
      });
      const person = input.personId
        ? await tx.person.findUnique({
            where: { id: input.personId },
            select: { name: true },
          })
        : null;
      const personName =
        person?.name ??
        (input.personId?.startsWith("tv:") ? "TV" : "Haushalt");
      if (mythicDrawn) {
        await tx.chronikEntry.create({
          data: {
            drawId: created.id,
            chestId: input.chestId,
            recipeId: mythicDrawn.recipe.id,
            recipeName: mythicDrawn.recipe.name,
            personId: input.personId,
            personName,
            drawnAt: created.drawnAt,
          },
        });
      }
      const account = await tx.talerAccount.findUnique({ where: { id: "haushalt" } });
      const freeCount = await tx.kistenDraw.count({
        where: { chestId: "alltag", pricePaid: 0, weekKey },
      });
      return {
        draw: toView(created as DrawRow, new Map(input.personId ? [[input.personId, personName]] : [])),
        balance: account?.balance ?? 0,
        freeAlltagUsed: freeCount > 0,
      };
    }

    const freeCount = await tx.kistenDraw.count({
      where: { chestId: "alltag", pricePaid: 0, weekKey },
    });
    const price = chestPrice(input.chestId, freeCount > 0);
    const account = await tx.talerAccount.findUnique({ where: { id: "haushalt" } });
    if (price > 0 && (!account || account.balance < price)) {
      throw new KistenError("taler", "Zu wenige Taler für diese Kiste.");
    }
    const created = await tx.kistenDraw.create({
      data: {
        chestId: input.chestId,
        recipeId: drawn.recipe.id,
        stage: drawn.stage,
        pricePaid: price,
        variant,
        weekKey,
        drawnByPersonId: input.personId,
      },
      include: DRAW_INCLUDE,
    });
    let balance = account?.balance ?? 0;
    if (price > 0) {
      const updated = await tx.talerAccount.update({
        where: { id: "haushalt" },
        data: { balance: { decrement: price } },
      });
      balance = updated.balance;
      await tx.talerEntry.create({
        data: {
          amount: -price,
          reason: `${chest.label} (${weekKey})`,
          source: "kiste",
          ref: `kisten:${created.id}`,
        },
      });
    }
    return {
      draw: toView(created as DrawRow),
      balance,
      freeAlltagUsed: Boolean(freeCount > 0) || (input.chestId === "alltag" && price === 0),
    };
  });
  return result;
}

/** Fehlende Zutaten auf die Einkaufsliste setzen; vorhandene bleiben einmalig. */
export async function addMissingIngredients(input: {
  recipeId: string;
  names: readonly string[];
  personId: string | null;
}): Promise<{ added: number; total: number }> {
  const recipe = await prisma.recipe.findUnique({
    where: { id: input.recipeId },
    select: { ingredients: { orderBy: { sortOrder: "asc" }, select: { name: true, quantityText: true } } },
  });
  if (!recipe) throw new KistenError("recipes", "Gericht nicht gefunden.");
  const wanted = new Set(input.names.map((name) => normalizeIngredientKey(name)));
  const missing = recipe.ingredients.filter((ingredient) => wanted.has(normalizeIngredientKey(ingredient.name)));
  if (missing.length === 0) return { added: 0, total: 0 };

  const existing = await prisma.shoppingItem.findMany({
    where: { deletedAt: null, done: false },
    select: { name: true },
  });
  const known = new Set(existing.map((item) => normalizeIngredientKey(item.name)));
  const toCreate: {
    name: string;
    quantity: string | null;
    category: string;
    createdByPersonId: string | null;
  }[] = [];
  for (const ingredient of missing) {
    const key = normalizeIngredientKey(ingredient.name);
    if (!key || known.has(key)) continue;
    known.add(key);
    toCreate.push({
      name: ingredient.name.slice(0, 80),
      quantity: ingredient.quantityText?.slice(0, 40) ?? null,
      category: categoryForIngredient(ingredient.name),
      createdByPersonId: input.personId,
    });
  }
  if (toCreate.length > 0) {
    await prisma.shoppingItem.createMany({ data: toCreate });
  }
  return { added: toCreate.length, total: missing.length };
}

export { classifyStage };
