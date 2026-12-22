/**
 * Datenbank-Seite für Taler-Verdienst, Wochenbonus und Essensbudget.
 *
 * Die Gutschrift läuft einmalig je abgeschlossener Woche und Person über
 * `TalerEntry.ref` (`wochenbonus:<weekKey>:<personId>`). Der gemeinsame Bonus
 * hat `wochenbonus:<weekKey>:gemeinsam`. Ein Neuladen erzeugt keine zweite
 * Buchung. Die Bedingung für den Bonus kommt aus echten Erledigungen der Woche
 * (`evaluateWeekShare`).
 */
import { prisma } from "../db";
import { endOfIsoWeek, startOfIsoWeek, todayKey, weekKeyOf, type DayKey } from "../date";
import { buildTaskViews } from "../haushalt/board";
import { buildWahrheit } from "../haushalt/wahrheit";
import { loadSnapshot } from "../repo";
import {
  MYTHIC_RESIDENT_COUNT,
  evaluateWeekShare,
  previousWeek,
  type WeekShareStatus,
} from "../mythic/schluss";
import {
  MEAL_BUDGET_SETTING_KEY,
  MEAL_SAVING_GOAL_CENTS,
  WEEK_BONUS_TALER,
  WEEK_TALER_SOURCE,
  buildWeekTalerReview,
  parseMealExpenseInput,
  summarizeMealBudget,
  weekBonusRef,
  weekSharedBonusRef,
  weekTalerRows,
  type WeekTalerReview,
  type WeekTalerReviewEntry,
} from "./woche";

export interface MealExpenseView {
  id: string;
  amountCents: number;
  spentOn: DayKey;
  purpose: string;
  weekKey: string;
  createdByPersonId: string | null;
  personName: string | null;
  createdAt: string;
}

export interface TalerWeekView {
  dayKey: DayKey;
  weekKey: string;
  from: DayKey;
  to: DayKey;
  balance: number;
  current: WeekTalerReview;
  previous: WeekTalerReview;
  expenses: MealExpenseView[];
  previousShare: WeekShareStatus;
  currentShare: WeekShareStatus;
  creditedNow: { personal: number; shared: number; total: number };
}

class TalerWeekError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TalerWeekError";
  }
}

function uniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Bucht einen Betrag genau einmal. `ref` ist eindeutig; ein zweiter Aufruf
 * findet die Buchung und ändert weder Konto noch Eintrag.
 */
async function creditOnce(input: {
  ref: string;
  amount: number;
  reason: string;
  source: string;
}): Promise<boolean> {
  const amount = Math.round(input.amount);
  if (amount <= 0) return false;
  if (!Number.isFinite(amount)) return false;
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.talerEntry.findUnique({
        where: { ref: input.ref },
        select: { id: true },
      });
      if (existing) return false;
      await tx.talerAccount.upsert({
        where: { id: "haushalt" },
        update: { balance: { increment: amount } },
        create: { id: "haushalt", balance: amount },
      });
      await tx.talerEntry.create({
        data: {
          amount,
          reason: input.reason.slice(0, 200),
          source: input.source,
          ref: input.ref,
        },
      });
      return true;
    });
  } catch (error) {
    if (uniqueViolation(error)) return false;
    throw error;
  }
}

/**
 * Gutschrift der abgeschlossenen Vorwoche: je Bewohner Punkte × 2 Taler und
 * der kleine gemeinsame Bonus, wenn alle drei ihren Anteil geschafft haben.
 * Idempotent je Woche über den eindeutigen `ref`.
 */
export async function ensureWeeklyTalerBonus(dayKey: DayKey = todayKey()): Promise<{
  weekKey: string;
  weekShare: WeekShareStatus;
  creditedNow: { personal: number; shared: number; total: number };
}> {
  const week = previousWeek(dayKey);
  const snapshot = await loadSnapshot(week.to);
  const tasks = buildTaskViews(snapshot);
  const wahrheit = buildWahrheit({
    people: snapshot.people,
    completions: snapshot.completions,
    tasks,
    dayKey: week.to,
  });
  const weekShare = evaluateWeekShare({
    people: snapshot.people,
    completions: snapshot.completions,
    tasks,
    dayKey: week.to,
  });

  const rows = weekTalerRows(
    wahrheit.people.map((person) => ({
      personId: person.personId,
      name: person.name,
      points: person.points,
    })),
  );

  let personal = 0;
  for (const row of rows) {
    if (row.taler <= 0) continue;
    const created = await creditOnce({
      ref: weekBonusRef(week.weekKey, row.personId),
      amount: row.taler,
      reason: `${row.name} · ${row.points} ${row.points === 1 ? "Punkt" : "Punkte"} in ${week.weekKey} · ${row.taler} Taler`,
      source: WEEK_TALER_SOURCE,
    });
    if (created) personal += row.taler;
  }

  let shared = 0;
  if (weekShare.granted) {
    const created = await creditOnce({
      ref: weekSharedBonusRef(week.weekKey),
      amount: WEEK_BONUS_TALER,
      reason: `Gemeinsamer Wochenbonus ${week.weekKey} · alle ${MYTHIC_RESIDENT_COUNT} Bewohner haben ihren Anteil geschafft`,
      source: WEEK_TALER_SOURCE,
    });
    if (created) shared = WEEK_BONUS_TALER;
  }

  return {
    weekKey: week.weekKey,
    weekShare,
    creditedNow: { personal, shared, total: personal + shared },
  };
}

/** Gesetztes Wochenbudget in Cents; 0 = noch nicht gesetzt. */
export async function getMealBudgetCents(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: MEAL_BUDGET_SETTING_KEY } });
  if (!row) return 0;
  const value = Number(row.value);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(99_999_99, Math.round(value));
}

export async function setMealBudgetCents(cents: number): Promise<number> {
  const safe = Number.isFinite(cents) ? Math.min(99_999_99, Math.max(0, Math.round(cents))) : 0;
  await prisma.setting.upsert({
    where: { key: MEAL_BUDGET_SETTING_KEY },
    update: { value: String(safe) },
    create: { key: MEAL_BUDGET_SETTING_KEY, value: String(safe) },
  });
  return safe;
}

/** Trägt eine echte Ausgabe ein. Kein Eintrag ohne Betrag, Datum und Zweck. */
export async function addMealExpense(input: {
  amount: string;
  spentOn: string;
  purpose: string;
  personId: string | null;
}): Promise<MealExpenseView> {
  const parsed = parseMealExpenseInput(input);
  if (!parsed.ok) throw new TalerWeekError(parsed.error);
  const row = await prisma.mealExpense.create({
    data: {
      amountCents: parsed.amountCents,
      spentOn: parsed.spentOn,
      purpose: parsed.purpose,
      weekKey: weekKeyOf(parsed.spentOn),
      createdByPersonId: input.personId,
    },
    include: { createdBy: { select: { name: true } } },
  });
  return toExpenseView(row);
}

export async function deleteMealExpense(id: string, personId: string | null): Promise<void> {
  if (!id) return;
  // Nur die eintragende Person oder eine Person aus dem Haushalt darf löschen;
  // die Aktion prüft den Haushalt schon vorher.
  await prisma.mealExpense.deleteMany({ where: { id, ...(personId ? {} : { createdByPersonId: null }) } });
}

type ExpenseRow = {
  id: string;
  amountCents: number;
  spentOn: string;
  purpose: string;
  weekKey: string;
  createdByPersonId: string | null;
  createdAt: Date;
  createdBy?: { name: string } | null;
};

function toExpenseView(row: ExpenseRow): MealExpenseView {
  return {
    id: row.id,
    amountCents: row.amountCents,
    spentOn: row.spentOn as DayKey,
    purpose: row.purpose,
    weekKey: row.weekKey,
    createdByPersonId: row.createdByPersonId ?? null,
    personName: row.createdBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function listForWeek<Row extends { weekKey: string }>(rows: readonly Row[], weekKey: string): Row[] {
  return rows.filter((row) => row.weekKey === weekKey);
}

/**
 * Lädt alles für Budgetkarte und Wochenrückblick: laufende Woche und
 * abgeschlossene Vorwoche, Buchungen, Ausgaben und Budget. Die Gutschrift der
 * Vorwoche wird dabei einmalig gebucht.
 */
export async function loadTalerWeek(dayKey: DayKey = todayKey()): Promise<TalerWeekView> {
  const ensured = await ensureWeeklyTalerBonus(dayKey);
  const from = startOfIsoWeek(dayKey);
  const to = endOfIsoWeek(dayKey);
  const weekKey = weekKeyOf(dayKey);
  const prev = previousWeek(dayKey);

  const [snapshotCurrent, snapshotPrev, expenseRows, account, budgetCents, entryRows] = await Promise.all([
    loadSnapshot(dayKey),
    loadSnapshot(prev.to),
    prisma.mealExpense.findMany({
      where: { weekKey: { in: [weekKey, prev.weekKey] } },
      include: { createdBy: { select: { name: true } } },
      orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
    }),
    prisma.talerAccount.findUnique({ where: { id: "haushalt" } }),
    getMealBudgetCents(),
    prisma.talerEntry.findMany({
      where: {
        source: WEEK_TALER_SOURCE,
        OR: [
          { ref: { startsWith: `${WEEK_TALER_SOURCE}:${weekKey}:` } },
          { ref: { startsWith: `${WEEK_TALER_SOURCE}:${prev.weekKey}:` } },
        ],
      },
      select: { amount: true, ref: true },
    }),
  ]);

  const entries: WeekTalerReviewEntry[] = entryRows.map((row) => ({
    amount: row.amount,
    ref: row.ref,
  }));

  const tasksCurrent = buildTaskViews(snapshotCurrent);
  const wahrheitCurrent = buildWahrheit({
    people: snapshotCurrent.people,
    completions: snapshotCurrent.completions,
    tasks: tasksCurrent,
    dayKey,
  });
  const currentShare = evaluateWeekShare({
    people: snapshotCurrent.people,
    completions: snapshotCurrent.completions,
    tasks: tasksCurrent,
    dayKey,
  });

  const tasksPrev = buildTaskViews(snapshotPrev);
  const wahrheitPrev = buildWahrheit({
    people: snapshotPrev.people,
    completions: snapshotPrev.completions,
    tasks: tasksPrev,
    dayKey: prev.to,
  });
  const previousShare = ensured.weekShare;

  const expenses = expenseRows.map((row) => toExpenseView(row as ExpenseRow));
  const currentExpenses = listForWeek(expenses, weekKey);
  const previousExpenses = listForWeek(expenses, prev.weekKey);

  const current = buildWeekTalerReview({
    weekKey,
    from,
    to,
    completed: false,
    people: wahrheitCurrent.people,
    entries,
    expenses: currentExpenses,
    budgetCents,
    bonusGranted: currentShare.granted,
    bonusSentence: currentShare.sentence,
    goalCents: MEAL_SAVING_GOAL_CENTS,
  });

  const previous = buildWeekTalerReview({
    weekKey: prev.weekKey,
    from: prev.from,
    to: prev.to,
    completed: true,
    people: wahrheitPrev.people,
    entries,
    expenses: previousExpenses,
    budgetCents,
    bonusGranted: previousShare.granted,
    bonusSentence: previousShare.sentence,
    goalCents: MEAL_SAVING_GOAL_CENTS,
  });

  return {
    dayKey,
    weekKey,
    from,
    to,
    balance: account?.balance ?? 0,
    current,
    previous,
    expenses: currentExpenses,
    previousShare,
    currentShare,
    creditedNow: ensured.creditedNow,
  };
}

/** Kurzer Stand für die Karte im Essenbereich: nur die laufende Woche. */
export async function loadMealBudgetCard(dayKey: DayKey = todayKey()): Promise<{
  weekKey: string;
  from: DayKey;
  to: DayKey;
  spentCents: number;
  savedCents: number;
  budgetCents: number;
  goalCents: number;
  goalPercent: number;
  hasEntries: boolean;
  hasBudget: boolean;
  entryCount: number;
}> {
  const weekKey = weekKeyOf(dayKey);
  const [rows, budgetCents] = await Promise.all([
    prisma.mealExpense.findMany({
      where: { weekKey },
      select: { amountCents: true },
    }),
    getMealBudgetCents(),
  ]);
  const spentCents = rows.reduce(
    (sum, row) => sum + (Number.isFinite(row.amountCents) ? Math.max(0, row.amountCents) : 0),
    0,
  );
  const summary = summarizeMealBudget({
    spentCents,
    budgetCents,
    entryCount: rows.length,
    goalCents: MEAL_SAVING_GOAL_CENTS,
  });
  return {
    weekKey,
    from: startOfIsoWeek(dayKey),
    to: endOfIsoWeek(dayKey),
    spentCents: summary.spentCents,
    savedCents: summary.savedCents,
    budgetCents: summary.budgetCents,
    goalCents: summary.goalCents,
    goalPercent: summary.goalPercent,
    hasEntries: summary.hasEntries,
    hasBudget: summary.hasBudget,
    entryCount: rows.length,
  };
}

export { TalerWeekError };
