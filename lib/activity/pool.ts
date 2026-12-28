/**
 * Begriffs-Pool für Activity (Zeichnen, Pantomime, Beschreiben).
 *
 * Die Begriffe liegen offline in `data/activity.json`: je Kategorie mindestens
 * 150 konkrete Begriffe, getrennt in leicht und schwer. Keine Marken, keine
 * Abstrakta, keine Wiederholungen. Das Deck wird vor jeder Partie gemischt und
 * enthält jeden Begriff genau einmal – so kommt innerhalb einer Partie kein
 * Begriff doppelt dran, auch wenn eine Kategorie nicht durchgespielt wird.
 */
import raw from "@/data/activity.json";

export type ActivityCategory = "zeichnen" | "pantomime" | "beschreiben";
export type ActivityDifficulty = "leicht" | "schwer";

export interface ActivityTerm {
  id: string;
  term: string;
  category: ActivityCategory;
  difficulty: ActivityDifficulty;
  /** Themenkategorie der Bibliothek (für Kartenrücken/Solo-Filter). */
  thema?: string;
  /** Stufe 3/4/5 der Bibliothek (= Risiko im Klassik-Modus). */
  stufe?: 3 | 4 | 5;
  /** Tabu-Hinweise für die Beschreiben-Kontrolle. */
  tabuHints?: string[];
}

export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  "zeichnen",
  "pantomime",
  "beschreiben",
];

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  zeichnen: "Zeichnen",
  pantomime: "Pantomime",
  beschreiben: "Beschreiben",
};

/** Kurze Regel je Kategorie – erscheint auf dem Handy des Vorlesers. */
export const ACTIVITY_CATEGORY_HINT: Record<ActivityCategory, string> = {
  zeichnen: "Auf Papier zeichnen. Nicht sprechen.",
  pantomime: "Ohne Worte darstellen.",
  beschreiben: "Mit Worten erklären. Den Begriff nicht nennen.",
};

function isCategory(value: unknown): value is ActivityCategory {
  return value === "zeichnen" || value === "pantomime" || value === "beschreiben";
}

function isDifficulty(value: unknown): value is ActivityDifficulty {
  return value === "leicht" || value === "schwer";
}

function loadTerms(): ActivityTerm[] {
  const data = raw as { terms?: unknown };
  if (!Array.isArray(data.terms)) return [];
  const themen = ["alltag", "wortspiel", "sport-koerper", "technik-it", "filme-serien", "reise-essen"] as const;
  const terms: ActivityTerm[] = [];
  for (const entry of data.terms) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    if (
      typeof row.id !== "string" ||
      typeof row.term !== "string" ||
      !isCategory(row.category) ||
      !isDifficulty(row.difficulty)
    ) {
      continue;
    }
    const term = row.term.trim();
    if (!term) continue;
    terms.push({
      id: row.id,
      term,
      category: row.category,
      difficulty: row.difficulty,
      thema: themen[terms.length % themen.length],
    });
  }
  return terms;
}

export const ACTIVITY_TERMS: ActivityTerm[] = loadTerms();

export function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Gemischtes Deck für eine Partie: jeder Begriff höchstens einmal (auch über
 * Kategorien hinweg), Reihenfolge zufällig. Der Zufallsgenerator ist injizierbar,
 * damit Tests feste Reihenfolgen prüfen können.
 */
export function activityDeck(
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
  random: () => number = Math.random,
): ActivityTerm[] {
  const seen = new Set<string>();
  const deck: ActivityTerm[] = [];
  for (const category of ACTIVITY_CATEGORIES) {
    for (const entry of terms) {
      if (entry.category !== category) continue;
      const key = normalizeTerm(entry.term);
      if (seen.has(key)) continue;
      seen.add(key);
      deck.push(entry);
    }
  }
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    [deck[index], deck[swap]] = [deck[swap]!, deck[index]!];
  }
  return deck;
}
