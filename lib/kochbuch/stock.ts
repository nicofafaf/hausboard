/**
 * Bestand im Haushalt: Zutaten eines Gerichts gegen die Namen prüfen, die im
 * Haushalt stehen. Mengen zählen nicht, nur Namen.
 *
 * Eine Zutat ist da, wenn ein Artikel mit gleichem Namen oder gleichem
 * Grundwort existiert. Groß-/Kleinschreibung und Umlaute sind egal.
 * Reine Gewürze (Salz, Pfeffer, Öl, Zucker, Mehl, Wasser) sind immer da.
 */

/** Immer da, in normalisierter Form (Öl → ol). */
export const SPICE_WORDS = ["salz", "pfeffer", "ol", "zucker", "mehl", "wasser"] as const;

/** Kleinschreibung, Umlaute auf den Grundlaut, nur Buchstaben, Ziffern, Leerzeichen. */
export function normalizeName(value: string): string {
  return value
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Das Grundwort ist das letzte Wort: „Passierte Tomaten“ → „tomaten“. */
export function headWord(value: string): string {
  const words = normalizeName(value).split(" ").filter(Boolean);
  return words[words.length - 1] ?? "";
}

/** Einfache Mehrzahl: Tomate/Tomaten, Zwiebel/Zwiebeln, Apfel/Äpfel. */
function sameHead(left: string, right: string): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  const pairs: [string, string][] = [
    [left, right],
    [right, left],
  ];
  for (const [a, b] of pairs) {
    if (a === `${b}n` || a === `${b}en` || a === `${b}e` || a === `${b}s`) return true;
  }
  return false;
}

export function isSpice(name: string): boolean {
  const head = headWord(name);
  return (SPICE_WORDS as readonly string[]).includes(head);
}

/** Steht die Zutat im Haushalt? Gewürze zählen immer als da. */
export function ingredientInStock(ingredient: string, stock: readonly string[]): boolean {
  if (isSpice(ingredient)) return true;
  const name = normalizeName(ingredient);
  if (!name) return true;
  const head = headWord(ingredient);
  for (const entry of stock) {
    const other = normalizeName(entry);
    if (!other) continue;
    if (other === name) return true;
    if (sameHead(head, headWord(entry))) return true;
  }
  return false;
}

/** Genau die fehlenden Zutaten, jede einmal, in der Reihenfolge des Rezepts. */
export function missingIngredients(
  ingredients: readonly string[],
  stock: readonly string[],
): string[] {
  const seen = new Set<string>();
  const missing: string[] = [];
  for (const ingredient of ingredients) {
    const key = normalizeName(ingredient);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (!ingredientInStock(ingredient, stock)) missing.push(ingredient);
  }
  return missing;
}

export interface Cookable {
  canCook: boolean;
  missing: string[];
}

export function cookable(ingredients: readonly string[], stock: readonly string[]): Cookable {
  const missing = missingIngredients(ingredients, stock);
  return { canCook: missing.length === 0, missing };
}
