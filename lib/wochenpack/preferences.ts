/**
 * Allergien, Abneigungen und Reste: reine Regeln, damit Ziehen und Tests
 * dieselbe Entscheidung sehen. Allergien sperren hart. Abneigungen sperren
 * erst ab zwei Personen; wird eine Stufe sonst leer, werden sie gelockert.
 */
import { normalizeIngredientKey } from "./recipes";
import type { DrawRecipe } from "./stages";

export interface FoodPerson {
  id: string;
  name: string;
  allergies: readonly string[];
  dislikes: readonly string[];
}

export interface PersonHit {
  personId: string;
  personName: string;
  term: string;
  ingredient: string;
}

export interface RecipeFit {
  allergyHits: PersonHit[];
  dislikeHits: PersonHit[];
  /** Personen, die mindestens eine Zutat nicht mögen. */
  dislikePersons: string[];
  note: string | null;
}

const FOOD_CACHE = new Map<string, string>();

export function normalizeFood(value: string): string {
  const cached = FOOD_CACHE.get(value);
  if (cached !== undefined) return cached;
  const normalized = normalizeIngredientKey(value)
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (FOOD_CACHE.size < 20_000) FOOD_CACHE.set(value, normalized);
  return normalized;
}

const VARIANT_CACHE = new Map<string, string[]>();

function variants(term: string): string[] {
  const base = normalizeFood(term);
  if (!base) return [];
  const cached = VARIANT_CACHE.get(base);
  if (cached) return cached;
  const result = new Set([base]);
  if (base === "nuss" || base === "nuesse" || base === "nuss" || base.includes("nuss")) {
    for (const nut of ["nuss", "nuesse", "haselnuss", "walnuss", "erdnuss", "mandel", "cashew", "pistaz", "pecan", "macadamia"]) {
      result.add(nut);
    }
  }
  if (base === "ei" || base === "eier") {
    result.add("ei");
    result.add("eier");
  }
  if (base === "milch" || base === "milchprodukt" || base === "milchprodukte") {
    result.add("milch");
    result.add("sahne");
    result.add("butter");
    result.add("kaese");
    result.add("quark");
    result.add("joghurt");
  }
  const list = [...result];
  VARIANT_CACHE.set(base, list);
  return list;
}

function valueMatchesTerm(value: string, term: string): boolean {
  if (!value) return false;
  return variants(term).some((variant) => {
    if (value === variant || value.includes(variant)) return true;
    return variant.length >= 4 && variant.includes(value);
  });
}

/** Eine Zutat passt zu einem Allergie-/Abneigungsbegriff. */
export function ingredientMatchesTerm(ingredient: string, term: string): boolean {
  return valueMatchesTerm(normalizeFood(ingredient), term);
}

export function fitRecipe(
  ingredients: readonly string[],
  people: readonly FoodPerson[],
): RecipeFit {
  const allergyHits: PersonHit[] = [];
  const dislikeHits: PersonHit[] = [];
  const dislikePersons = new Set<string>();
  const values = ingredients.map((name) => normalizeFood(name));
  const hit = (term: string): string | null => {
    const index = values.findIndex((value) => valueMatchesTerm(value, term));
    return index >= 0 ? ingredients[index] : null;
  };

  for (const person of people) {
    for (const allergy of person.allergies) {
      const ingredient = hit(allergy);
      if (ingredient) {
        allergyHits.push({
          personId: person.id,
          personName: person.name,
          term: allergy,
          ingredient,
        });
      }
    }
    for (const dislike of person.dislikes) {
      const ingredient = hit(dislike);
      if (ingredient) {
        dislikeHits.push({
          personId: person.id,
          personName: person.name,
          term: dislike,
          ingredient,
        });
        dislikePersons.add(person.id);
      }
    }
  }

  const names = (hits: PersonHit[]) =>
    [...new Map(hits.map((hit) => [hit.personId, hit.personName])).values()].join(", ");
  const terms = (hits: PersonHit[]) =>
    [...new Set(hits.map((hit) => hit.term))].join(", ");

  const note = allergyHits.length
    ? `nicht für ${names(allergyHits)} (${terms(allergyHits)})`
    : dislikeHits.length
      ? `nicht für ${names(dislikeHits)} (${terms(dislikeHits)})`
      : null;

  return {
    allergyHits,
    dislikeHits,
    dislikePersons: [...dislikePersons],
    note,
  };
}

export function recipeIngredients(recipe: DrawRecipe): string[] {
  return (recipe.ingredients ?? []).map((ingredient) => ingredient.name);
}

export function hasLeftoverMatch(recipe: DrawRecipe, leftovers: readonly string[]): boolean {
  if (leftovers.length === 0) return false;
  const ingredients = recipeIngredients(recipe);
  return leftovers.some((term) => ingredients.some((name) => ingredientMatchesTerm(name, term)));
}

/** Höchstens fünf saubere Reste, wie sie in der Woche gespeichert werden. */
export function normalizeLeftovers(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const clean = value.trim().replace(/\s+/g, " ").slice(0, 40);
    const key = normalizeFood(clean);
    if (!clean || !key || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 5) break;
  }
  return result;
}

export const TIME_BUDGETS = [20, 30, 45, 60] as const;

export function normalizeTimeBudget(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  return (TIME_BUDGETS as readonly number[]).includes(number) ? number : null;
}
