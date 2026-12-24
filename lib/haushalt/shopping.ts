/**
 * Einkaufsliste: reine Eingabe-, Gruppierungs- und Vorschlagslogik. Keine
 * Punkte, keine Fristen. Alte Kategorien bleiben lesbar, neue tragen die
 * Reihenfolge aus dem Laden.
 */

export const SHOPPING_CATEGORIES = [
  "Obst",
  "Gemüse",
  "Fleisch",
  "Milch",
  "Vorrat",
  "Obst und Gemüse",
  "Milchprodukte",
  "Getränke",
  "Haushalt",
] as const;

export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

/** Sammelgruppe für alte und unbekannte Einträge, immer zuletzt. */
export const SHOPPING_FALLBACK = "Sonstiges";

const DISPLAY_ORDER = [
  "Obst",
  "Gemüse",
  "Fleisch",
  "Milch",
  "Vorrat",
  "Obst und Gemüse",
  "Milchprodukte",
  "Getränke",
  "Haushalt",
  SHOPPING_FALLBACK,
];

export interface ShoppingItemView {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  done: boolean;
  /** Dringend: steht oben in der Mitte der Bühne. */
  priority?: boolean;
  /** Wer das Ding eingetragen hat, für die Bühne. */
  createdByName?: string | null;
  /** ISO-Zeitpunkt; die Bühne zeigt daraus den Tag. */
  createdAt?: string | null;
  completedAt?: string | null;
  /** Weich gelöscht: bleibt für „Rückgängig“ kurz erreichbar. */
  deletedAt?: string | null;
}

export interface ShoppingInput {
  name: string;
  quantity: string | null;
  category: string;
}

export type ShoppingParseResult =
  | { ok: true; value: ShoppingInput }
  | { ok: false; error: string };

function clean(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** Alte Namen auf die heutige Gruppe abbilden; Unbekanntes bleibt sammelbar. */
export function normalizeShoppingCategory(category: string): string {
  const value = category.trim();
  if ((SHOPPING_CATEGORIES as readonly string[]).includes(value)) return value;
  if (value === "Kühlregal") return "Milchprodukte";
  if (value === "Obst & Gemüse") return "Obst und Gemüse";
  if (value === "Getränke" || value === "Haushalt" || value === "Vorrat") return value;
  return SHOPPING_FALLBACK;
}

/** Formularwerte prüfen; eine unbekannte Kategorie fällt ruhig auf „Vorrat“. */
export function parseShoppingInput(formData: FormData): ShoppingParseResult {
  const name = clean(formData.get("name"));
  if (name.length < 2) return { ok: false, error: "Der Name braucht mindestens zwei Zeichen. Gib einen längeren Namen ein." };
  if (name.length > 80) return { ok: false, error: "Der Name ist zu lang (maximal 80 Zeichen)." };

  const quantity = clean(formData.get("quantity"));
  if (quantity.length > 40) {
    return { ok: false, error: "Die Menge ist zu lang (maximal 40 Zeichen)." };
  }

  const rawCategory = clean(formData.get("category"));
  const category = (SHOPPING_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as ShoppingCategory)
    : "Vorrat";

  return {
    ok: true,
    value: { name, quantity: quantity || null, category },
  };
}

export interface ShoppingGroup {
  category: string;
  items: ShoppingItemView[];
}

export interface ShoppingGroups {
  open: ShoppingGroup[];
  done: ShoppingItemView[];
  openCount: number;
  doneCount: number;
  totalCount: number;
}

/** Offene nach Kategorien, erledigte gesammelt darunter. */
export function groupShoppingItems(items: readonly ShoppingItemView[]): ShoppingGroups {
  const visible = items.filter((item) => !item.deletedAt);
  const open = visible
    .filter((item) => !item.done)
    .map((item) => ({ ...item, category: normalizeShoppingCategory(item.category) }))
    .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)));
  const done = visible
    .filter((item) => item.done)
    .sort((left, right) => (right.completedAt ?? "").localeCompare(left.completedAt ?? ""));
  const groups: ShoppingGroup[] = DISPLAY_ORDER.map((category) => ({
    category,
    items: open.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);

  return {
    open: groups,
    done,
    openCount: open.length,
    doneCount: done.length,
    totalCount: open.length + done.length,
  };
}

/** „noch 12 von 18“ – die Zeile am Listenkopf. */
export function shoppingProgressLabel(openCount: number, totalCount: number): string {
  if (totalCount === 0) return "Liste leer";
  return `noch ${openCount} von ${totalCount}`;
}

// --- Essenskarten -----------------------------------------------------------

export interface MealIngredientView {
  id: string;
  name: string;
  shoppingItemId: string | null;
}

export interface MealCardView {
  id: string;
  title: string;
  ingredients: MealIngredientView[];
}

export interface MealProgress {
  total: number;
  bought: number;
  complete: boolean;
  missing: MealIngredientView[];
}

/** Eine Zutat gilt als gekauft, wenn ihr Eintrag erledigt ist – auch nach dem Aufräumen. */
export function mealProgress(
  card: MealCardView,
  items: readonly ShoppingItemView[],
): MealProgress {
  const byId = new Map(items.map((item) => [item.id, item]));
  const missing: MealIngredientView[] = [];
  let bought = 0;
  for (const ingredient of card.ingredients) {
    const item = ingredient.shoppingItemId ? byId.get(ingredient.shoppingItemId) : null;
    if (item?.done) bought += 1;
    else missing.push(ingredient);
  }
  return {
    total: card.ingredients.length,
    bought,
    complete: card.ingredients.length > 0 && bought === card.ingredients.length,
    missing,
  };
}

// --- Vorschläge -------------------------------------------------------------

export interface ShoppingSuggestion {
  name: string;
  reason: "frequent" | "ingredient";
  /** Nur bei Zutaten: zu welcher Essenskarte sie gehören. */
  mealTitle?: string;
  /** Nur bei Zutaten: die Zutat, die mit dem Tipp verknüpft wird. */
  ingredientId?: string;
}

/**
 * „Oft gekauft" aus dem erledigten Verlauf, „fehlt" aus offenen Zutaten der
 * Essenskarten. Nur Vorschläge – hinzugefügt wird erst mit einem Tipp.
 */
export function buildShoppingSuggestions(
  items: readonly ShoppingItemView[],
  cards: readonly MealCardView[],
  limit = 6,
): ShoppingSuggestion[] {
  const visible = items.filter((item) => !item.deletedAt);
  const openNames = new Set(
    visible.filter((item) => !item.done).map((item) => item.name.trim().toLowerCase()),
  );

  // Auch aufgeräumte Einkäufe bleiben Verlauf – sie tragen die Häufigkeit.
  const frequency = new Map<string, { name: string; count: number }>();
  for (const item of items) {
    if (!item.done) continue;
    const key = item.name.trim().toLowerCase();
    if (!key) continue;
    const current = frequency.get(key);
    if (current) current.count += 1;
    else frequency.set(key, { name: item.name.trim(), count: 1 });
  }
  const frequent: ShoppingSuggestion[] = [...frequency.values()]
    .filter((entry) => entry.count >= 2 && !openNames.has(entry.name.toLowerCase()))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"))
    .slice(0, limit)
    .map((entry) => ({ name: entry.name, reason: "frequent" }));

  const missing: ShoppingSuggestion[] = [];
  const seen = new Set(frequent.map((entry) => entry.name.toLowerCase()));
  for (const card of cards) {
    const progress = mealProgress(card, items);
    for (const ingredient of progress.missing) {
      const key = ingredient.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      missing.push({
        name: ingredient.name.trim(),
        reason: "ingredient",
        mealTitle: card.title,
        ingredientId: ingredient.id,
      });
      if (frequent.length + missing.length >= limit) break;
    }
    if (frequent.length + missing.length >= limit) break;
  }

  return [...frequent, ...missing];
}
