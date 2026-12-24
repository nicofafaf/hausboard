/**
 * Taler-Verdienst der Woche, Wochenbonus und Essensbudget – reine Regeln.
 *
 * Feste Regeln:
 * - 1 Haushaltspunkt = 2 Taler. Taler entstehen nur durch Haushalt, nie durch
 *   echtes Geld.
 * - Die Gutschrift einer Woche ist je Person eindeutig; der gemeinsame Bonus
 *   ist je Woche eindeutig. Beides läuft über `TalerEntry.ref`.
 * - Der gemeinsame Bonus gilt nur, wenn alle drei Bewohner ihren Anteil
 *   geschafft haben (echte Erledigungen, `evaluateWeekShare`).
 * - Essensbudget: Ausgaben kommen ausschließlich aus Einträgen des Haushalts.
 *   Gespart = Wochenbudget − Ausgaben, aber nur wenn ein Budget gesetzt ist
 *   und mindestens eine Ausgabe eingetragen wurde. Ohne Einträge ist beides
 *   ehrlich 0.
 */
import { isDayKey, type DayKey } from "../date";
import { TALER_PER_POINT, talerForPoints } from "./rules";

export const WEEK_TALER_SOURCE = "wochenbonus";

/** Kleiner gemeinsamer Bonus, wenn alle drei ihren Anteil geschafft haben. */
export const WEEK_BONUS_POINTS = 5;
export const WEEK_BONUS_TALER = WEEK_BONUS_POINTS * TALER_PER_POINT;

/** Ziel: mindestens 50 Euro pro Woche sparen. */
export const MEAL_SAVING_GOAL_CENTS = 5000;
export const MEAL_BUDGET_SETTING_KEY = "mealBudgetCents";
export const MEAL_EXPENSE_PURPOSE_MAX = 60;

export function weekBonusRef(weekKey: string, personId: string): string {
  return `${WEEK_TALER_SOURCE}:${weekKey}:${personId}`;
}

export function weekSharedBonusRef(weekKey: string): string {
  return `${WEEK_TALER_SOURCE}:${weekKey}:gemeinsam`;
}

export interface WeekTalerPerson {
  personId: string;
  name: string;
  points: number;
  taler: number;
}

/** Rechnet die erledigten Punkte je Bewohner in Taler um. */
export function weekTalerRows(
  people: readonly { personId: string; name: string; points: number }[],
): WeekTalerPerson[] {
  return people.map((person) => {
    const points = Number.isFinite(person.points) ? Math.max(0, Math.round(person.points)) : 0;
    return {
      personId: person.personId,
      name: person.name,
      points,
      taler: talerForPoints(points),
    };
  });
}

/** „12,50“ oder „12.50“ oder „12“ → Cents; alles andere ist ungültig. */
export function parseEuroToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s|€/g, "");
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.replace(",", ".").split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isFinite(cents) || !Number.isInteger(cents)) return null;
  return cents;
}

export type MealExpenseInputResult =
  | { ok: true; amountCents: number; spentOn: DayKey; purpose: string }
  | { ok: false; error: string };

/** Prüft Betrag, Datum und Zweck einer Ausgabe. */
export function parseMealExpenseInput(input: {
  amount: string;
  spentOn: string;
  purpose: string;
}): MealExpenseInputResult {
  const amountCents = parseEuroToCents(input.amount);
  if (amountCents === null || amountCents <= 0) {
    return { ok: false, error: "Der Betrag muss größer als 0 sein. Gib eine Zahl ein, zum Beispiel 12,50." };
  }
  if (amountCents > 99_999_99) {
    return { ok: false, error: "Der Betrag ist zu groß." };
  }
  const spentOn = input.spentOn.trim();
  if (!isDayKey(spentOn)) {
    return { ok: false, error: "Das Datum fehlt oder ist ungültig. Wähle ein gültiges Datum." };
  }
  const purpose = input.purpose.trim().replace(/\s+/g, " ");
  if (purpose.length < 2) {
    return { ok: false, error: "Der Zweck fehlt. Gib einen kurzen Grund ein, zum Beispiel Wocheneinkauf." };
  }
  return {
    ok: true,
    amountCents,
    spentOn,
    purpose: purpose.slice(0, MEAL_EXPENSE_PURPOSE_MAX),
  };
}

export interface MealBudgetSummary {
  spentCents: number;
  budgetCents: number;
  savedCents: number;
  goalCents: number;
  /** 0 bis 100 für den Messing-Balken. */
  goalPercent: number;
  hasEntries: boolean;
  hasBudget: boolean;
}

/** Stand der Budgetkarte: ausgegeben, gespart, Zielbalken. Nichts erfunden. */
export function summarizeMealBudget(input: {
  spentCents: number;
  budgetCents: number;
  entryCount: number;
  goalCents?: number;
}): MealBudgetSummary {
  const goalCents = input.goalCents ?? MEAL_SAVING_GOAL_CENTS;
  const spentCents = Number.isFinite(input.spentCents) ? Math.max(0, Math.round(input.spentCents)) : 0;
  const budgetCents = Number.isFinite(input.budgetCents) ? Math.max(0, Math.round(input.budgetCents)) : 0;
  const entryCount = Number.isFinite(input.entryCount) ? Math.max(0, Math.round(input.entryCount)) : 0;
  const hasEntries = entryCount > 0;
  const hasBudget = budgetCents > 0;
  const savedCents = hasEntries && hasBudget ? Math.max(0, budgetCents - spentCents) : 0;
  const goalPercent = goalCents > 0 ? Math.min(100, Math.round((savedCents / goalCents) * 100)) : 0;
  return {
    spentCents,
    budgetCents,
    savedCents,
    goalCents,
    goalPercent,
    hasEntries,
    hasBudget,
  };
}

export interface WeekTalerPersonRow {
  personId: string;
  name: string;
  points: number;
  done: number;
  /** Punkte × 2 – die rechnerische Gutschrift der Woche. */
  taler: number;
  /** Tatsächlich gebuchte Taler aus `TalerEntry` (0, solange offen). */
  creditedTaler: number;
  /** Ausgaben, die diese Person eingetragen hat. */
  spentCents: number;
}

export interface WeekTalerReview {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  /** true = abgeschlossene Woche, Gutschrift ist gebucht. */
  completed: boolean;
  people: WeekTalerPersonRow[];
  totalPoints: number;
  totalTaler: number;
  totalCreditedTaler: number;
  totalSpentCents: number;
  /** Gemeinsamer Bonus, gebucht bzw. bei erfüllter Bedingung. */
  bonusTaler: number;
  bonusGranted: boolean;
  bonusSentence: string;
  savedCents: number;
  budgetCents: number;
  goalCents: number;
  goalPercent: number;
  entryCount: number;
  hasEntries: boolean;
  hasBudget: boolean;
}

export interface WeekTalerReviewExpense {
  amountCents: number;
  createdByPersonId: string | null;
}

export interface WeekTalerReviewEntry {
  amount: number;
  ref: string | null;
}

/**
 * Baut den Wochenrückblick für eine Woche: Punkte, Taler-Gutschrift,
 * Ausgaben je Person und die Summen fürs Haus. Gebuchte Taler kommen aus den
 * echten `TalerEntry`-Zeilen; offene Wochen zeigen nur die Rechnung.
 */
export function buildWeekTalerReview(input: {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  completed: boolean;
  people: readonly { personId: string; name: string; points: number; done: number }[];
  entries: readonly WeekTalerReviewEntry[];
  expenses: readonly WeekTalerReviewExpense[];
  budgetCents: number;
  bonusGranted: boolean;
  bonusSentence: string;
  goalCents?: number;
}): WeekTalerReview {
  const goalCents = input.goalCents ?? MEAL_SAVING_GOAL_CENTS;
  const entryByRef = new Map<string, number>();
  for (const entry of input.entries) {
    if (!entry.ref) continue;
    entryByRef.set(entry.ref, (entryByRef.get(entry.ref) ?? 0) + entry.amount);
  }

  const spentByPerson = new Map<string, number>();
  for (const expense of input.expenses) {
    if (!expense.createdByPersonId) continue;
    spentByPerson.set(
      expense.createdByPersonId,
      (spentByPerson.get(expense.createdByPersonId) ?? 0) + Math.max(0, Math.round(expense.amountCents)),
    );
  }

  const people: WeekTalerPersonRow[] = weekTalerRows(
    input.people.map((person) => ({
      personId: person.personId,
      name: person.name,
      points: person.points,
    })),
  ).map((row, index) => ({
    ...row,
    done: Math.max(0, Math.round(input.people[index]?.done ?? 0)),
    creditedTaler: entryByRef.get(weekBonusRef(input.weekKey, row.personId)) ?? 0,
    spentCents: spentByPerson.get(row.personId) ?? 0,
  }));

  const totalPoints = people.reduce((sum, row) => sum + row.points, 0);
  const totalTaler = people.reduce((sum, row) => sum + row.taler, 0);
  const totalCreditedTaler = people.reduce((sum, row) => sum + row.creditedTaler, 0);
  const totalSpentCents = input.expenses.reduce(
    (sum, expense) => sum + (Number.isFinite(expense.amountCents) ? Math.max(0, Math.round(expense.amountCents)) : 0),
    0,
  );
  const budget = summarizeMealBudget({
    spentCents: totalSpentCents,
    budgetCents: input.budgetCents,
    entryCount: input.expenses.length,
    goalCents,
  });
  const sharedEntry = entryByRef.get(weekSharedBonusRef(input.weekKey)) ?? 0;
  const bonusTaler = input.completed ? sharedEntry : input.bonusGranted ? WEEK_BONUS_TALER : 0;

  return {
    weekKey: input.weekKey,
    from: input.from,
    to: input.to,
    completed: input.completed,
    people,
    totalPoints,
    totalTaler,
    totalCreditedTaler,
    totalSpentCents,
    bonusTaler,
    bonusGranted: input.bonusGranted || sharedEntry > 0,
    bonusSentence: input.bonusSentence,
    savedCents: budget.savedCents,
    budgetCents: budget.budgetCents,
    goalCents: budget.goalCents,
    goalPercent: budget.goalPercent,
    entryCount: budget.hasEntries ? input.expenses.length : 0,
    hasEntries: budget.hasEntries,
    hasBudget: budget.hasBudget,
  };
}

/** Euro-Anzeige aus Cents, z. B. 1250 → „12,50 €“. */
export function formatEuro(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  return `${(safe / 100).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

/** Punkte × 2 = Taler, als Satz für den ehrlichen Nachweis. */
export function talerRuleSentence(points: number): string {
  const value = Math.max(0, Math.round(points));
  return `${value} ${value === 1 ? "Punkt" : "Punkte"} × ${TALER_PER_POINT} = ${talerForPoints(value)} Taler`;
}
