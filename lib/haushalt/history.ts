/**
 * Verlauf: Erledigungen nach Person und Zeitraum filtern, mit Quelle und
 * Rückgängig-Regel (nur heute und gestern). Reine Funktionen für die Tests.
 */
import { addDays, formatDate, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import { residentIds, residents } from "./residents";

export type HistoryRange = "7" | "30" | "90" | "all";

export const HISTORY_RANGES: { value: HistoryRange; label: string }[] = [
  { value: "7", label: "7 Tage" },
  { value: "30", label: "30 Tage" },
  { value: "90", label: "90 Tage" },
  { value: "all", label: "Gesamt" },
];

export function parseHistoryRange(value: string | undefined): HistoryRange {
  return HISTORY_RANGES.some((range) => range.value === value)
    ? (value as HistoryRange)
    : "30";
}

export interface HistoryFilter {
  personId: string | null;
  range: HistoryRange;
}

export interface HistoryEntry {
  id: string;
  taskId: string;
  taskTitle: string;
  areaName: string;
  personId: string;
  personName: string;
  /** Bei Hilfe durch einen Gast: sein Name, nicht die Punkteperson. */
  guestName?: string | null;
  completedOn: DayKey;
  points: number;
  source: string;
  occurrenceKey: string;
  createdAt: string;
  /** Für Lastauswertungen: private Aufgaben zählen dort nicht mit. */
  scope?: "SHARED" | "PRIVATE";
}

/** Erster Tag des Zeitraums (null = gesamter Zeitraum). */
export function rangeStart(dayKey: DayKey, range: HistoryRange): DayKey | null {
  if (range === "all") return null;
  return addDays(dayKey, -(Number(range) - 1));
}

/** "1 Punkt" / "4 Punkte" – nie die Abkürzung "P.". */
export function pointsLabel(points: number): string {
  return points === 1 ? "1 Punkt" : `${points} Punkte`;
}

/** "1 Erledigung" / "2 Erledigungen". */
export function completionsLabel(count: number): string {
  return count === 1 ? "1 Erledigung" : `${count} Erledigungen`;
}

export function sourceLabel(source: string): string {
  if (source === "GUEST") return "mit Gast";
  if (source === "TAKEOVER") return "übernommen";
  if (source === "ON_USE") return "nach Bedarf";
  return "selbst";
}

/** Fehlklicks nur für heute und gestern korrigierbar. */
export function canUndo(completedOn: DayKey, dayKey: DayKey): boolean {
  return completedOn === dayKey || completedOn === addDays(dayKey, -1);
}

export interface HistoryRow extends HistoryEntry {
  sourceLabel: string;
  canUndo: boolean;
  timeLabel: string;
}

export interface HistoryDay {
  dayKey: DayKey;
  label: string;
  rows: HistoryRow[];
}

export interface HistoryTotals {
  personId: string;
  name: string;
  points: number;
  count: number;
}

export interface HistoryView {
  rows: HistoryRow[];
  days: HistoryDay[];
  totals: HistoryTotals[];
  totalPoints: number;
  totalCount: number;
  periodLabel: string;
  from: DayKey | null;
}

export function formatTime(iso: string, timeZone = "Europe/Berlin"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function dayLabel(dayKey: DayKey, today: DayKey): string {
  if (dayKey === today) return "Heute";
  if (dayKey === addDays(today, -1)) return "Gestern";
  return formatDate(dayKey);
}

export function buildHistory(
  entries: HistoryEntry[],
  people: PersonRecord[],
  dayKey: DayKey,
  filter: HistoryFilter,
): HistoryView {
  const from = rangeStart(dayKey, filter.range);
  const allowed = residentIds(people);

  const selected = entries
    .filter((entry) => allowed.has(entry.personId))
    .filter((entry) => (filter.personId ? entry.personId === filter.personId : true))
    .filter((entry) => (from ? entry.completedOn >= from : true))
    .filter((entry) => entry.completedOn <= dayKey)
    .sort((a, b) =>
      a.completedOn === b.completedOn
        ? b.createdAt.localeCompare(a.createdAt)
        : b.completedOn.localeCompare(a.completedOn),
    );

  const rows: HistoryRow[] = selected.map((entry) => ({
    ...entry,
    sourceLabel: sourceLabel(entry.source),
    canUndo: canUndo(entry.completedOn, dayKey),
    timeLabel: formatTime(entry.createdAt),
  }));

  const days: HistoryDay[] = [];
  for (const row of rows) {
    const last = days[days.length - 1];
    if (last && last.dayKey === row.completedOn) {
      last.rows.push(row);
    } else {
      days.push({ dayKey: row.completedOn, label: dayLabel(row.completedOn, dayKey), rows: [row] });
    }
  }

  const totals = residents(people).map((person) => {
    const personRows = rows.filter((row) => row.personId === person.id);
    return {
      personId: person.id,
      name: person.name,
      points: personRows.reduce((sum, row) => sum + row.points, 0),
      count: personRows.length,
    };
  });

  return {
    rows,
    days,
    totals,
    totalPoints: rows.reduce((sum, row) => sum + row.points, 0),
    totalCount: rows.length,
    periodLabel:
      filter.range === "all" ? "gesamter Zeitraum" : `letzte ${filter.range} Tage`,
    from,
  };
}
