/**
 * Das Kochbuch: alle Gerichte nach Kategorie, mit dem Bestand im Haushalt
 * abgeglichen. Keine neue Tabelle – die Rezepte und die Einkaufsliste gibt es
 * schon.
 *
 * Bestand = Einkaufsliste (offen und erledigt, inklusive Kategorie „Vorrat“)
 * plus die Zutaten der Essenskarten dieser Woche („Küche“). Mehr Vorrat kennt
 * die App nicht; so ist die Rechnung ehrlich und bleibt an einer Stelle.
 */
import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import { cardLookFromName, ingredientQuantity, type PackCardView } from "../packs/cards";
import { DISH_CATEGORIES } from "../packs/teller";
import { cookable } from "./stock";

export type CookFilter = "alles" | "kann" | "fehlt";

export const COOK_FILTERS: { id: CookFilter; label: string }[] = [
  { id: "kann", label: "Kann ich kochen" },
  { id: "fehlt", label: "Fehlt was" },
  { id: "alles", label: "Alles" },
];

export const COOK_PAGE_SIZE = 60;

export interface StockView {
  names: string[];
  /** So viele Namen kommen aus der Einkaufsliste (Kategorie Vorrat). */
  vorrat: number;
  /** So viele Namen stehen auf der Einkaufsliste. */
  einkauf: number;
  /** So viele Namen kommen aus den Essenskarten dieser Woche. */
  kueche: number;
}

export async function loadStock(): Promise<StockView> {
  const [items, cards] = await Promise.all([
    prisma.shoppingItem.findMany({
      where: { deletedAt: null },
      select: { name: true, category: true },
    }),
    prisma.mealCard.findMany({
      where: { weekKey: weekKeyOf(todayKey()) },
      select: { ingredients: { select: { name: true } } },
    }),
  ]);
  const kueche = cards.flatMap((card) => card.ingredients.map((ingredient) => ingredient.name));
  const names = [...new Set([...items.map((item) => item.name), ...kueche])];
  return {
    names,
    vorrat: items.filter((item) => item.category === "Vorrat").length,
    einkauf: items.length,
    kueche: kueche.length,
  };
}

export interface CookbookRow {
  recipeId: string;
  name: string;
  categoryId: string;
  category: string;
  timeMinutes: number | null;
  canCook: boolean;
  missing: string[];
  ingredients: { name: string; quantity: string | null }[];
}

export interface CookbookCategory {
  id: string;
  label: string;
  count: number;
}

export interface CookbookView {
  rows: CookbookRow[];
  total: number;
  shown: number;
  page: number;
  pages: number;
  group: string;
  filter: CookFilter;
  query: string;
  categories: CookbookCategory[];
  stock: StockView;
  cookableCount: number;
  missingCount: number;
}

function normalizeSearch(value: string): string {
  return value.trim().toLocaleLowerCase("de-DE");
}

/** Eine Karte für den Inspektor aus Runde V. */
export function cardForRow(row: CookbookRow): PackCardView {
  const look = cardLookFromName({ recipeId: row.recipeId, name: row.name });
  return {
    recipeId: row.recipeId,
    name: row.name,
    stage: "alltag",
    tier: "bronze",
    isNew: false,
    duplicate: false,
    timeMinutes: row.timeMinutes,
    category: row.category,
    categoryId: row.categoryId,
    accent: look.accent,
    garnishIndex: look.garnishIndex,
    hash: look.hash,
    ingredients: row.ingredients,
    portions: 4,
    serial: "",
  };
}

export async function loadCookbook(input: {
  group?: string | null;
  filter?: string | null;
  query?: string | null;
  page?: number;
} = {}): Promise<CookbookView> {
  const filter: CookFilter =
    input.filter === "alles" || input.filter === "fehlt" ? input.filter : "kann";
  const group = input.group && input.group !== "alle" ? input.group : "alle";
  const query = normalizeSearch(input.query ?? "");
  const requestedPage = Math.max(1, Math.trunc(input.page ?? 1));

  const [recipes, stock] = await Promise.all([
    prisma.recipe.findMany({
      select: {
        id: true,
        name: true,
        group: true,
        tags: true,
        timeMinutes: true,
        ingredients: {
          orderBy: { sortOrder: "asc" },
          select: { name: true, quantityText: true, amount: true, unit: true },
        },
      },
    }),
    loadStock(),
  ]);

  const all: CookbookRow[] = recipes.map((recipe) => {
    const look = cardLookFromName({
      recipeId: recipe.id,
      name: recipe.name,
      group: recipe.group,
      tags: recipe.tags,
    });
    const ingredients = recipe.ingredients.map((ingredient) => ({
      name: ingredient.name,
      quantity: ingredientQuantity(ingredient),
    }));
    const check = cookable(
      ingredients.map((ingredient) => ingredient.name),
      stock.names,
    );
    return {
      recipeId: recipe.id,
      name: recipe.name,
      categoryId: look.categoryId,
      category: look.category,
      timeMinutes: recipe.timeMinutes,
      canCook: check.canCook,
      missing: check.missing,
      ingredients,
    };
  });

  const counts = new Map<string, number>();
  for (const row of all) counts.set(row.categoryId, (counts.get(row.categoryId) ?? 0) + 1);
  const categories: CookbookCategory[] = DISH_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    count: counts.get(category.id) ?? 0,
  })).sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "de"));

  const filtered = all
    .filter((row) => group === "alle" || row.categoryId === group)
    .filter((row) => (filter === "kann" ? row.canCook : filter === "fehlt" ? !row.canCook : true))
    .filter((row) => !query || normalizeSearch(row.name).includes(query))
    .sort((left, right) => {
      if (left.canCook !== right.canCook) return left.canCook ? -1 : 1;
      return left.name.localeCompare(right.name, "de");
    });

  const pages = Math.max(1, Math.ceil(filtered.length / COOK_PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  const rows = filtered.slice((page - 1) * COOK_PAGE_SIZE, page * COOK_PAGE_SIZE);

  return {
    rows,
    total: all.length,
    shown: filtered.length,
    page,
    pages,
    group,
    filter,
    query: input.query ?? "",
    categories,
    stock,
    cookableCount: all.filter((row) => row.canCook).length,
    missingCount: all.filter((row) => !row.canCook).length,
  };
}
