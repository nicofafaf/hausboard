/**
 * Fünf Auslöser für Push-Benachrichtigungen. Reine Regeln ohne Datenbank:
 * Eingaben kommen herein, die Uhr und der Tag ebenfalls, damit jeder Fall
 * testbar bleibt. Die Zustellung und das „einmal pro Tag“ liegen in
 * `triggerSend.ts`.
 */
import { weekdayIndex, type DayKey } from "../date";
import { MEAL_SAVING_GOAL_CENTS, formatEuro } from "../taler/woche";
import type { PushDraft } from "./notifications";
import type { PushPrefs } from "./prefs";

export type TriggerKind = "due" | "waste" | "weekDraw" | "tvFree" | "budget";

export type TriggerField = "dueToday" | "waste" | "weekDraw" | "tvFree" | "budget";

export interface TriggerDef {
  key: TriggerKind;
  field: TriggerField;
  label: string;
}

export const TRIGGER_DEFS: TriggerDef[] = [
  { key: "due", field: "dueToday", label: "Aufgabe heute fällig" },
  { key: "waste", field: "waste", label: "Müll rausstellen" },
  { key: "weekDraw", field: "weekDraw", label: "Wochenzug startet oder endet" },
  { key: "tvFree", field: "tvFree", label: "TV läuft, Fernbedienung frei" },
  { key: "budget", field: "budget", label: "Essensbudget" },
];

/** Morgens ab 07:00 gelten Aufgabe und Müll-Tag. */
export const MORNING_START_MINUTE = 7 * 60;
/** Der Wochenzug startet montags früh. */
export const WEEK_DRAW_START_MINUTE = 7 * 60;
/** Der Wochenzug endet sonntags am Abend. */
export const WEEK_DRAW_END_MINUTE = 18 * 60;
/** TV-frei meldet sich nur am Abend, einmal pro Abend. */
export const TV_EVENING_START_MINUTE = 18 * 60;
export const TV_EVENING_END_MINUTE = 23 * 60;

/** Unter 50 € gespart gilt als zu wenig. */
export const BUDGET_LOW_SAVED_CENTS = MEAL_SAVING_GOAL_CENTS;

export function triggerEnabled(prefs: Pick<PushPrefs, TriggerField>, kind: TriggerKind): boolean {
  const entry = TRIGGER_DEFS.find((item) => item.key === kind);
  return entry ? prefs[entry.field] !== false : false;
}

export type WeekDrawEvent = "start" | "end" | null;

/** Montag ab 07:00 = Start, Sonntag ab 18:00 = Ende. */
export function weekDrawEvent(dayKey: DayKey, minuteOfDay: number): WeekDrawEvent {
  const weekday = weekdayIndex(dayKey);
  if (weekday === 0 && minuteOfDay >= WEEK_DRAW_START_MINUTE) return "start";
  if (weekday === 6 && minuteOfDay >= WEEK_DRAW_END_MINUTE) return "end";
  return null;
}

export interface TriggerBudget {
  hasBudget: boolean;
  hasEntries: boolean;
  spentCents: number;
  budgetCents: number;
  savedCents: number;
}

export interface TriggerContext {
  dayKey: DayKey;
  weekKey: string;
  minuteOfDay: number;
  prefs: PushPrefs;
  /** Eigene Aufgaben, die heute fällig sind. */
  dueTasks: { id: string; title: string }[];
  /** Müllarten, die heute raus müssen. */
  wasteToday: string[];
  /** Wochenzug-Ereignis und die eigenen Aufgaben dieser Woche. */
  weekDraw: { event: WeekDrawEvent; ownTitles: string[] };
  /** Zustand von TV und Fernbedienung. */
  tv: { online: boolean; screenOn: boolean; paused: boolean; controllerActive: boolean };
  budget: TriggerBudget | null;
}

export interface TriggerRun {
  kind: TriggerKind;
  /** Schlüssel für PushRun: verhindert doppelte Zustellung. */
  runKind: string;
  runDayKey: string;
  draft: PushDraft;
}

function taskList(titles: string[]): string {
  const clean = titles.map((title) => title.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length <= 3) return clean.join(", ");
  return `${clean.slice(0, 3).join(", ")} +${clean.length - 3} weitere`;
}

export function buildTriggerDrafts(input: TriggerContext): TriggerRun[] {
  const runs: TriggerRun[] = [];
  const day = input.dayKey;

  // 1. Aufgabe heute fällig: morgens, eine Nachricht je Aufgabe.
  if (triggerEnabled(input.prefs, "due") && input.minuteOfDay >= MORNING_START_MINUTE) {
    for (const task of input.dueTasks) {
      runs.push({
        kind: "due",
        runKind: `due:${task.id}`,
        runDayKey: day,
        draft: {
          kind: "due",
          title: "HausBoard",
          body: `Heute fällig: ${task.title}`,
          tag: `hb-due-${day}-${task.id}`,
          url: "/meine",
        },
      });
    }
  }

  // 2. Müll rausstellen: am Tag selbst, morgens.
  const waste = [...new Set(input.wasteToday.map((label) => label.trim()).filter(Boolean))];
  if (triggerEnabled(input.prefs, "waste") && input.minuteOfDay >= MORNING_START_MINUTE && waste.length > 0) {
    runs.push({
      kind: "waste",
      runKind: "waste-day",
      runDayKey: day,
      draft: {
        kind: "waste-day",
        title: "HausBoard",
        body: `Heute rausstellen: ${waste.join(" + ")}`,
        tag: `hb-waste-day-${day}`,
        url: "/muell",
      },
    });
  }

  // 3. Wochenzug startet oder endet, mit den eigenen Aufgaben.
  const event = input.weekDraw.event;
  const own = input.weekDraw.ownTitles.map((title) => title.trim()).filter(Boolean);
  if (triggerEnabled(input.prefs, "weekDraw") && event && own.length > 0) {
    const when = event === "start" ? "startet" : "endet";
    runs.push({
      kind: "weekDraw",
      runKind: `weekdraw-${event}`,
      runDayKey: day,
      draft: {
        kind: "weekdraw",
        title: "HausBoard",
        body: `Wochenzug ${when} · Deine Aufgaben: ${taskList(own)}`,
        tag: `hb-weekdraw-${event}-${day}`,
        url: "/woche/zug",
      },
    });
  }

  // 4. TV läuft und die Fernbedienung ist frei: abends, einmal pro Abend.
  if (
    triggerEnabled(input.prefs, "tvFree") &&
    input.minuteOfDay >= TV_EVENING_START_MINUTE &&
    input.minuteOfDay < TV_EVENING_END_MINUTE &&
    input.tv.online &&
    input.tv.screenOn &&
    !input.tv.paused &&
    !input.tv.controllerActive
  ) {
    runs.push({
      kind: "tvFree",
      runKind: "tv-free",
      runDayKey: day,
      draft: {
        kind: "tvfree",
        title: "HausBoard",
        body: "TV läuft. Die Fernbedienung ist frei.",
        tag: `hb-tvfree-${day}`,
        url: "/fernbedienung",
      },
    });
  }

  // 5. Essensbudget: Wochenziel gerissen oder unter 50 € gespart.
  if (triggerEnabled(input.prefs, "budget") && input.budget) {
    const budget = input.budget;
    if (budget.hasBudget && budget.hasEntries) {
      if (budget.spentCents >= budget.budgetCents) {
        runs.push({
          kind: "budget",
          runKind: "budget-over",
          runDayKey: input.weekKey,
          draft: {
            kind: "budget",
            title: "HausBoard",
            body: `Wochenziel gerissen: ${formatEuro(budget.spentCents)} von ${formatEuro(budget.budgetCents)}.`,
            tag: `hb-budget-${input.weekKey}`,
            url: "/essen/budget",
          },
        });
      } else if (budget.savedCents < BUDGET_LOW_SAVED_CENTS) {
        runs.push({
          kind: "budget",
          runKind: "budget-low",
          runDayKey: input.weekKey,
          draft: {
            kind: "budget",
            title: "HausBoard",
            body: `Unter 50 € gespart: nur noch ${formatEuro(budget.savedCents)} übrig.`,
            tag: `hb-budget-${input.weekKey}`,
            url: "/essen/budget",
          },
        });
      }
    }
  }

  return runs;
}
