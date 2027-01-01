/**
 * Datums-Helfer. Alle Tages-Keys sind lokale Kalendertage "YYYY-MM-DD".
 * Gerechnet wird auf UTC-Mittag desselben Kalendertags, damit
 * Sommer-/Winterzeit keine Rolle spielt.
 */
import { now } from "./clock";
import type { DayKey } from "./types";

export type { DayKey };

export const TIME_ZONE = "Europe/Berlin";

const MS_PER_DAY = 86_400_000;

const pad = (value: number) => String(value).padStart(2, "0");

function utcToKey(date: Date): DayKey {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function keyToUtc(key: DayKey): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** Heutiger Kalendertag in Europe/Berlin (auch nach Mitternacht auf dem TV korrekt). */
export function todayKey(at: Date = now(), timeZone: string = TIME_ZONE): DayKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDays(key: DayKey, amount: number): DayKey {
  const date = keyToUtc(key);
  date.setUTCDate(date.getUTCDate() + amount);
  return utcToKey(date);
}

/** Ganze Tage von `from` bis `to` (positiv, wenn `to` später liegt). */
export function diffDays(from: DayKey, to: DayKey): number {
  return Math.round((keyToUtc(to).getTime() - keyToUtc(from).getTime()) / MS_PER_DAY);
}

export function compareDayKeys(a: DayKey, b: DayKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function yearOf(key: DayKey): number {
  return Number(key.slice(0, 4));
}

export function monthOf(key: DayKey): number {
  return Number(key.slice(5, 7));
}

/** "MM-DD" – für Saisonfenster. */
export function dayMonth(key: DayKey): string {
  return key.slice(5);
}

export function monthKeyOf(key: DayKey): string {
  return key.slice(0, 7);
}

/** ISO-Kalenderwoche und ISO-Jahr zu einem Kalendertag. */
export function isoWeekOf(key: DayKey): { year: number; week: number } {
  const date = keyToUtc(key);
  const thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNumber = (thursday.getUTCDay() + 6) % 7; // Montag = 0
  thursday.setUTCDate(thursday.getUTCDate() - dayNumber + 3);

  const isoYear = thursday.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const firstDayNumber = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNumber + 3);

  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * MS_PER_DAY));
  return { year: isoYear, week };
}

export function isoWeekNumber(key: DayKey): number {
  return isoWeekOf(key).week;
}

/** Eindeutiger Wochen-Key, z. B. "2026-W49" (Jahreswechsel inklusive). */
export function weekKeyOf(key: DayKey): string {
  const { year, week } = isoWeekOf(key);
  return `${year}-W${pad(week)}`;
}

export function startOfIsoWeek(key: DayKey): DayKey {
  const date = keyToUtc(key);
  const dayNumber = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNumber);
  return utcToKey(date);
}

export function endOfIsoWeek(key: DayKey): DayKey {
  return addDays(startOfIsoWeek(key), 6);
}

/** Saisonfenster, z. B. 11-01 bis 03-31 über den Jahreswechsel. */
export function inSeason(key: DayKey, from = "11-01", to = "03-31"): boolean {
  const current = dayMonth(key);
  if (from <= to) return current >= from && current <= to;
  return current >= from || current <= to;
}

const WEEKDAY_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function weekdayShort(key: DayKey): string {
  return WEEKDAY_SHORT[weekdayIndex(key)];
}

/** Wochentag als Zahl: 0 = Montag, 6 = Sonntag. */
export function weekdayIndex(key: DayKey): number {
  return (keyToUtc(key).getUTCDay() + 6) % 7;
}

export function formatLongMonth(key: DayKey): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(keyToUtc(key));
}

export function formatLongDate(key: DayKey, sprache: "de" | "en" = "de"): string {
  return new Intl.DateTimeFormat(sprache === "en" ? "en-GB" : "de-DE", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(keyToUtc(key));
}

export function formatDate(key: DayKey): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(keyToUtc(key));
}

/** Uhrzeit HH:MM in der Haushalts-Zeitzone. */
export function formatClock(date: Date = now(), timeZone = TIME_ZONE): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatWeekRange(key: DayKey): string {
  return `${formatDate(startOfIsoWeek(key))} – ${formatDate(endOfIsoWeek(key))}`;
}
