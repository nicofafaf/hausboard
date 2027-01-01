/**
 * Rhythmus-Engine: entscheidet pro Kalendertag, ob eine Aufgabe fällig ist.
 * Reine Funktionen ohne DB-Zugriff – dadurch direkt testbar.
 */
import {
  addDays,
  dayMonth,
  diffDays,
  inSeason,
  monthKeyOf,
  monthOf,
  startOfIsoWeek,
  yearOf,
  weekKeyOf,
  type DayKey,
} from "./date";
import { rulePoints } from "./pointsRules";

export type RhythmType =
  | "daily"
  | "weekly"
  | "weekly_rotation"
  | "monthly"
  | "every_x_days"
  | "every_2_weeks"
  | "every_4_weeks"
  | "every_2_3_weeks"
  | "every_3_months"
  | "semiannual"
  | "yearly"
  | "seasonal"
  | "once"
  | "on_use";

export interface RhythmSpec {
  type: RhythmType;
  /** Nur bei semiannual: feste Monate, z. B. [3, 10]. */
  months?: number[] | null;
  /** Nur bei seasonal: "11-01". */
  seasonFrom?: string | null;
  /** Nur bei seasonal: "03-31". */
  seasonTo?: string | null;
  /** Nur bei seasonal: "weekly". */
  cadence?: string | null;
  /** Nur bei once: fester Kalendertag "YYYY-MM-DD". */
  dueOn?: string | null;
  /** Nur bei every_x_days: Abstand in Tagen (2–60). */
  everyDays?: number | null;
}

export interface RhythmEvaluation {
  due: boolean;
  overdue: boolean;
  /** Tage seit der letzten Erledigung, null wenn noch nie erledigt. */
  daysSince: number | null;
  /** Schlüssel des aktuellen Vorkommens (Tag, Woche, Monat, on_use:<id>). */
  occurrenceKey: string;
  label: string;
  /** Kurze deutsche Begründung für die Oberfläche. */
  reason: string;
}

/** Feste Intervalle in Tagen (Vorgabe aus der Aufgabenstellung). */
const INTERVAL_DAYS: Partial<Record<RhythmType, number>> = {
  every_2_weeks: 14,
  every_4_weeks: 28,
  every_3_months: 90,
  yearly: 365,
};

/** Kulanz, bevor ein Intervall als "überfällig" gilt. */
const GRACE_DAYS = 7;

/** „Alle X Tage“: erlaubter Bereich und Vorgabe, wenn keine Zahl gesetzt ist. */
export const EVERY_X_DAYS_MIN = 2;
export const EVERY_X_DAYS_MAX = 60;
export const EVERY_X_DAYS_DEFAULT = 3;

/** Ganzzahliges Intervall 2…60; alles andere ergibt null. */
export function normalizeEveryDays(value: unknown): number | null {
  if (typeof value === "boolean" || value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return null;
  if (number < EVERY_X_DAYS_MIN || number > EVERY_X_DAYS_MAX) return null;
  return number;
}

/** Intervall für „alle X Tage“; ohne gültige Zahl gilt die Vorgabe. */
export function everyDaysOf(spec: Pick<RhythmSpec, "everyDays">): number {
  return normalizeEveryDays(spec.everyDays) ?? EVERY_X_DAYS_DEFAULT;
}

const MONTH_NAMES = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month);
}

function monthsLabel(months: number[]): string {
  return months.map(monthName).join(", ");
}

/** Deutsches Label für einen Rhythmus (für die Oberfläche). */
export function rhythmLabel(spec: RhythmSpec): string {
  switch (spec.type) {
    case "daily":
      return "Täglich";
    case "weekly":
      return "Wöchentlich";
    case "weekly_rotation":
      return "Wöchentlich (Rotation)";
    case "monthly":
      return "Monatlich";
    case "every_x_days":
      return `Alle ${everyDaysOf(spec)} Tage`;
    case "every_2_weeks":
      return "Alle 2 Wochen";
    case "every_4_weeks":
      return "Alle 4 Wochen";
    case "every_2_3_weeks":
      return "Alle 2–3 Wochen";
    case "every_3_months":
      return "Alle 3 Monate";
    case "semiannual":
      return spec.months && spec.months.length > 0
        ? `Halbjährlich (${monthsLabel(spec.months)})`
        : "Halbjährlich";
    case "yearly":
      return "Jährlich";
    case "seasonal":
      return `Saisonal (${seasonLabel(spec.seasonFrom ?? "11-01", spec.seasonTo ?? "03-31")})`;
    case "once":
      return "Einmalig";
    case "on_use":
      return "Nach Bedarf";
    default:
      return spec.type;
  }
}

function seasonLabel(from: string, to: string): string {
  return `${from.split("-").reverse().join(".")}–${to.split("-").reverse().join(".")}`;
}

/**
 * Schlüssel des Vorkommens, gegen das eine Erledigung zählt.
 * - daily und Intervalle: der Tag
 * - weekly, weekly_rotation und seasonal: die ISO-Kalenderwoche
 * - semiannual mit Monaten: der Monat
 * - on_use: der ausgelöste Auftrag
 */
export function occurrenceKeyFor(
  spec: RhythmSpec,
  dayKey: DayKey,
  onUseRequestId: string | null = null,
): string {
  switch (spec.type) {
    case "daily":
      return dayKey;
    case "weekly":
    case "weekly_rotation":
    case "seasonal":
      return weekKeyOf(dayKey);
    case "semiannual":
      return spec.months && spec.months.length > 0 ? monthKeyOf(dayKey) : dayKey;
    case "monthly":
      return monthKeyOf(dayKey);
    case "every_x_days":
      return dayKey;
    case "once":
      return `once:${spec.dueOn ?? dayKey}`;
    case "on_use":
      return onUseRequestId ? `on_use:${onUseRequestId}` : `on_use:${dayKey}`;
    default:
      return dayKey;
  }
}

function intervalResult(
  base: Pick<RhythmEvaluation, "occurrenceKey" | "daysSince" | "label">,
  interval: number,
  daysSince: number | null,
): RhythmEvaluation {
  const due = daysSince === null || daysSince >= interval;
  const overdue = daysSince !== null && daysSince >= interval + GRACE_DAYS;
  let reason: string;
  if (daysSince === null) {
    reason = "noch nie erledigt";
  } else if (due) {
    reason = `fällig seit ${daysSince - interval} Tagen`;
  } else {
    reason = `wieder fällig in ${interval - daysSince} Tagen`;
  }
  return { ...base, due, overdue, reason };
}

export function evaluateRhythm(
  spec: RhythmSpec,
  lastCompletedOn: DayKey | null,
  dayKey: DayKey,
  options: { onUseRequestId?: string | null } = {},
): RhythmEvaluation {
  const daysSince = lastCompletedOn ? diffDays(lastCompletedOn, dayKey) : null;
  const occurrenceKey = occurrenceKeyFor(spec, dayKey, options.onUseRequestId ?? null);
  const base = { occurrenceKey, daysSince, label: rhythmLabel(spec) };

  switch (spec.type) {
    case "daily": {
      const doneToday = lastCompletedOn === dayKey;
      return {
        ...base,
        due: !doneToday,
        overdue: false,
        reason: doneToday ? "heute erledigt" : "täglich fällig",
      };
    }

    case "weekly":
    case "weekly_rotation": {
      const currentWeek = weekKeyOf(dayKey);
      const doneThisWeek = lastCompletedOn !== null && weekKeyOf(lastCompletedOn) === currentWeek;
      const weeksLate =
        lastCompletedOn === null
          ? 0
          : Math.round(diffDays(startOfIsoWeek(lastCompletedOn), startOfIsoWeek(dayKey)) / 7);
      return {
        ...base,
        due: !doneThisWeek,
        overdue: !doneThisWeek && weeksLate >= 2,
        reason: doneThisWeek
          ? "diese Woche erledigt"
          : weeksLate >= 2
            ? `seit ${weeksLate} Wochen offen`
            : "diese Woche offen",
      };
    }

    case "monthly": {
      const currentMonth = monthKeyOf(dayKey);
      const doneThisMonth = lastCompletedOn !== null && monthKeyOf(lastCompletedOn) === currentMonth;
      const monthsLate =
        lastCompletedOn === null
          ? 0
          : yearOf(dayKey) * 12 + monthOf(dayKey) - (yearOf(lastCompletedOn) * 12 + monthOf(lastCompletedOn));
      return {
        ...base,
        due: !doneThisMonth,
        overdue: !doneThisMonth && monthsLate >= 2,
        reason: doneThisMonth
          ? "diesen Monat erledigt"
          : monthsLate >= 2
            ? `seit ${monthsLate} Monaten offen`
            : "diesen Monat offen",
      };
    }

    case "every_x_days": {
      return intervalResult(base, everyDaysOf(spec), daysSince);
    }

    case "seasonal": {
      const from = spec.seasonFrom ?? "11-01";
      const to = spec.seasonTo ?? "03-31";
      if (!inSeason(dayKey, from, to)) {
        return {
          ...base,
          due: false,
          overdue: false,
          reason: `außerhalb der Saison (${seasonLabel(from, to)})`,
        };
      }
      const doneThisWeek =
        lastCompletedOn !== null && weekKeyOf(lastCompletedOn) === weekKeyOf(dayKey);
      return {
        ...base,
        due: !doneThisWeek,
        overdue: false,
        reason: doneThisWeek ? "diese Woche erledigt" : "in der Saison wöchentlich fällig",
      };
    }

    case "every_2_3_weeks": {
      // Fenster 2–3 Wochen: ab 14 Tagen fällig, ab dem 22. Tag überfällig.
      const due = daysSince === null || daysSince >= 14;
      const overdue = daysSince !== null && daysSince > 21;
      let reason: string;
      if (daysSince === null) reason = "noch nie erledigt";
      else if (due) reason = `zuletzt vor ${daysSince} Tagen`;
      else reason = `wieder fällig in ${14 - daysSince} Tagen`;
      return { ...base, due, overdue, reason };
    }

    case "semiannual": {
      if (spec.months && spec.months.length > 0) {
        const inWindow = spec.months.includes(monthOf(dayKey));
        const doneThisMonth =
          lastCompletedOn !== null && monthKeyOf(lastCompletedOn) === monthKeyOf(dayKey);
        return {
          ...base,
          due: inWindow && !doneThisMonth,
          overdue: false,
          reason: inWindow
            ? doneThisMonth
              ? "diesen Monat erledigt"
              : "in diesem Monat fällig"
            : `nur in ${monthsLabel(spec.months)}`,
        };
      }
      return intervalResult(base, 182, daysSince);
    }

    case "once": {
      const on = spec.dueOn ?? null;
      if (!on) {
        return { ...base, due: false, overdue: false, reason: "ohne Datum" };
      }
      const done = lastCompletedOn !== null && lastCompletedOn >= on;
      const lateDays = diffDays(on, dayKey);
      return {
        ...base,
        due: !done && lateDays >= 0,
        overdue: !done && lateDays > 0,
        reason: done
          ? "erledigt"
          : lateDays < 0
            ? `geplant für ${on}`
            : lateDays === 0
              ? "heute fällig"
              : `seit ${lateDays} Tagen offen`,
      };
    }

    case "on_use": {
      const due = Boolean(options.onUseRequestId);
      return {
        ...base,
        due,
        overdue: false,
        reason: due ? "angefordert" : "nur nach Bedarf",
      };
    }

    default: {
      const interval = INTERVAL_DAYS[spec.type];
      if (!interval) {
        return { ...base, due: false, overdue: false, reason: "unbekannter Rhythmus" };
      }
      return intervalResult(base, interval, daysSince);
    }
  }
}

/** Ein Monat später, Tag auf Monatsende begrenzt (31.01. → 28.02.). */
function addMonths(key: DayKey, months: number): DayKey {
  const year = yearOf(key);
  const month = monthOf(key);
  const day = Number(key.slice(8, 10));
  const total = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const safeDay = Math.min(day, lastDay);
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

/**
 * Nächstes Fälligkeitsdatum nach einer Erledigung. Die Aufgabe bleibt eine
 * Zeile; das nächste Vorkommen bekommt sein eigenes Datum und seinen eigenen
 * occurrenceKey. null = kein automatischer Termin (einmalig, nach Bedarf).
 */
export function nextDueOn(spec: RhythmSpec, completedOn: DayKey): DayKey | null {
  switch (spec.type) {
    case "daily":
      return addDays(completedOn, 1);
    case "weekly":
    case "weekly_rotation":
      return addDays(startOfIsoWeek(completedOn), 7);
    case "monthly":
      return addMonths(completedOn, 1);
    case "every_x_days":
      return addDays(completedOn, everyDaysOf(spec));
    case "every_2_3_weeks":
      return addDays(completedOn, 14);
    case "seasonal":
      return addDays(startOfIsoWeek(completedOn), 7);
    case "semiannual":
      if (spec.months && spec.months.length > 0) return null;
      return addDays(completedOn, 182);
    case "once":
    case "on_use":
      return null;
    default: {
      const interval = INTERVAL_DAYS[spec.type];
      return interval ? addDays(completedOn, interval) : null;
    }
  }
}

/**
 * Punkte laut Punkteregeln (lib/pointsRules.ts):
 * - tägliche Aufgaben: immer 1 Punkt
 * - private Aufgaben: immer 2 Punkte (weniger als gemeinsame)
 * - gemeinsame Aufgaben: gespeicherte Punkte, keine Abzüge
 */
export function awardedPoints(
  task: { scope: string; points: number },
  spec: RhythmSpec,
): number {
  return rulePoints(task.scope, spec.type, task.points);
}
