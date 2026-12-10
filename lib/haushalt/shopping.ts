/**
 * Einkaufsliste: reine Eingabe- und Gruppierungslogik. Keine Punkte, keine
 * Fristen, keine Erinnerungen – nur Dinge, die beim nächsten Einkauf mit
 * sollen.
 */

export const SHOPPING_CATEGORIES = [
  "Obst & Gemüse",
  "Kühlregal",
  "Vorrat",
  "Haushalt",
  "Sonstiges",
] as const;

export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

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
}

export interface ShoppingInput {
  name: string;
  quantity: string | null;
  category: ShoppingCategory;
}

export type ShoppingParseResult =
  | { ok: true; value: ShoppingInput }
  | { ok: false; error: string };

function clean(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** Formularwerte prüfen; die Kategorie fällt freundlich auf „Sonstiges“ zurück. */
export function parseShoppingInput(formData: FormData): ShoppingParseResult {
  const name = clean(formData.get("name"));
  if (name.length < 2) return { ok: false, error: "Bitte einen Namen mit mindestens zwei Zeichen." };
  if (name.length > 80) return { ok: false, error: "Der Name ist zu lang (maximal 80 Zeichen)." };

  const quantity = clean(formData.get("quantity"));
  if (quantity.length > 40) {
    return { ok: false, error: "Die Menge ist zu lang (maximal 40 Zeichen)." };
  }

  const rawCategory = clean(formData.get("category"));
  const category = (SHOPPING_CATEGORIES as readonly string[]).includes(rawCategory)
    ? (rawCategory as ShoppingCategory)
    : "Sonstiges";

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
}

/** Offene nach Kategorien, erledigte gesammelt darunter. */
export function groupShoppingItems(items: readonly ShoppingItemView[]): ShoppingGroups {
  const normalize = (category: string): string =>
    (SHOPPING_CATEGORIES as readonly string[]).includes(category) ? category : "Sonstiges";
  const open = items
    .filter((item) => !item.done)
    .map((item) => ({ ...item, category: normalize(item.category) }))
    .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)));
  const done = items.filter((item) => item.done);
  const groups: ShoppingGroup[] = SHOPPING_CATEGORIES.map((category) => ({
    category,
    items: open.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);

  return { open: groups, done, openCount: open.length };
}
