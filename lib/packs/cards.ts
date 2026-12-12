/**
 * Eine gezogene Karte, so wie Handy, TV und Inspektor sie brauchen.
 *
 * Die Zeichnung kommt nicht aus einem Foto, sondern aus der Gericht-ID:
 * Kategorie, Akzent und Garnitur-Position sind fest. `lookForCard` baut
 * daraus wieder dieselbe SVG-Illustration.
 */
import {
  DISH_CATEGORIES,
  DISH_GARNISH_POSITIONS,
  categoryIngredients,
  dishLook,
  type DishLook,
} from "./teller";
import type { PackTier } from "./tiers";

export interface PackCardIngredient {
  name: string;
  quantity: string | null;
}

export interface PackCardView {
  recipeId: string;
  name: string;
  stage: string;
  tier: PackTier;
  isNew: boolean;
  duplicate: boolean;
  timeMinutes: number | null;
  category: string;
  categoryId: string;
  accent: string;
  garnishIndex: number;
  hash: number;
  ingredients: PackCardIngredient[];
  portions: number;
  serial: string;
}

/** Die gespeicherten Look-Felder zurück in eine Zeichnung übersetzen. */
export function lookForCard(
  card: Pick<PackCardView, "categoryId" | "accent" | "garnishIndex" | "hash">,
): DishLook {
  const category =
    DISH_CATEGORIES.find((entry) => entry.id === card.categoryId) ?? DISH_CATEGORIES[0];
  const index =
    Math.abs(Math.trunc(card.garnishIndex)) % DISH_GARNISH_POSITIONS.length;
  return {
    category,
    accent: card.accent,
    garnishPosition: DISH_GARNISH_POSITIONS[index],
    hash: card.hash,
  };
}

/**
 * Zutaten der Karte. Bringt das Gericht keine mit, zeigt die Karte die drei
 * Zutaten seiner Kategorie – nie eine leere Zeile.
 */
export function cardIngredients(card: PackCardView): PackCardIngredient[] {
  if (card.ingredients.length > 0) return card.ingredients;
  return categoryIngredients(lookForCard(card).category).map((name) => ({
    name,
    quantity: null,
  }));
}

/** „4 Portionen“ aus dem Rezepttext; sonst der Haushalt mit vier. */
export function portionsFromText(text: string | null | undefined): number {
  if (!text) return 4;
  const match = text.match(/(\d{1,2})\s*(?:Portionen?|Pers(?:onen)?)/i);
  if (!match) return 4;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 && value <= 12 ? value : 4;
}

/** Lesbare Menge: „500 g“, „2 Dosen“ oder nur die Zahl. */
export function ingredientQuantity(ingredient: {
  quantityText?: string | null;
  amount?: number | null;
  unit?: string | null;
}): string | null {
  if (ingredient.quantityText) return ingredient.quantityText;
  if (ingredient.amount === null || ingredient.amount === undefined) return null;
  return `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ""}`;
}

/** Look-Felder aus Name, Gruppe und Tags – für Serienkarten ohne Zutaten. */
export function cardLookFromName(input: {
  recipeId: string;
  name: string;
  group?: string;
  tags?: string;
}): Pick<
  PackCardView,
  "category" | "categoryId" | "accent" | "garnishIndex" | "hash"
> {
  const look = dishLook({
    id: input.recipeId,
    name: input.name,
    group: input.group,
    tags: input.tags,
  });
  const garnishIndex = DISH_GARNISH_POSITIONS.indexOf(look.garnishPosition);
  return {
    category: look.category.label,
    categoryId: look.category.id,
    accent: look.accent,
    garnishIndex: garnishIndex >= 0 ? garnishIndex : 0,
    hash: look.hash,
  };
}
