/**
 * Die sechs Rücksetz-Wege. Reine Beschreibungen und die Bestätigungsregel;
 * die Datenbankarbeit liegt in `service.ts`.
 */

export const RESET_CONFIRM_WORD = "ZURÜCKSETZEN";

export type ResetScopeId = "week" | "weeks" | "tasks" | "party" | "mealCards" | "all";

export interface ResetScopeDefinition {
  id: ResetScopeId;
  title: string;
  deletes: string;
  button: string;
}

export const RESET_SCOPES: readonly ResetScopeDefinition[] = [
  {
    id: "week",
    title: "Wochenpack und Züge dieser Woche",
    deletes: "Wochenpack, Kisten, Karten und Planung dieser Woche. Der Wochenplan bleibt.",
    button: "Wochenpack dieser Woche löschen",
  },
  {
    id: "weeks",
    title: "Wochenpläne und Einkaufslisten aller Wochen",
    deletes: "Alle Wochenpläne, gezogenen Gerichte und Einkaufslisten aller Wochen.",
    button: "Alle Wochen und Einkäufe löschen",
  },
  {
    id: "tasks",
    title: "Aufgaben, Erledigungen, Punkte und Bestätigungen",
    deletes:
      "Alle Aufgaben, Erledigungen, Punkte, Taler-Buchungen, Bestätigungen und Tausch-Anfragen. Konten und Personen bleiben.",
    button: "Aufgaben und Punkte löschen",
  },
  {
    id: "party",
    title: "FamilieParty",
    deletes: "Laufende Partien, Verlauf, Statistiken und die Sammlung der FamilieParty.",
    button: "FamilieParty löschen",
  },
  {
    id: "mealCards",
    title: "Sammlung der Essenskarten",
    deletes: "Alle Essenskarten und ihre Zutaten. Einkaufsliste und Wochenpläne bleiben.",
    button: "Essenskarten löschen",
  },
  {
    id: "all",
    title: "Alles zurücksetzen",
    deletes:
      "Aufgaben, Punkte, Partien, Wochenpacks, Essenskarten und Einkauf. Personen, Konten und die Datenbank-Struktur bleiben.",
    button: "Alles löschen",
  },
] as const;

export function isResetScopeId(value: string): value is ResetScopeId {
  return RESET_SCOPES.some((scope) => scope.id === value);
}

/** Nur das ausgeschriebene Wort zählt – keine Checkbox, kein einfacher Knopf. */
export function resetConfirmationMatches(value: string): boolean {
  return value.trim() === RESET_CONFIRM_WORD;
}

export interface ResetCount {
  label: string;
  /** Einzahl, wenn 1 gezählt wird. */
  one?: string;
  count: number;
}

/** „12 Aufgaben · 43 Einkaufsartikel · 7 Partien“ */
export function formatResetCounts(counts: readonly ResetCount[]): string {
  return counts
    .map((entry) => `${entry.count} ${entry.count === 1 ? entry.one ?? entry.label : entry.label}`)
    .join(" · ");
}
