/**
 * Gespeicherte Wochenstatistik für den Sonntagsrückblick (W2).
 * Der Rückblick rechnet nicht live: einmal gespeichert, bleibt die Woche so,
 * wie sie beim Speichern war. Schlüssel: "wochenstatistik:<weekKey>".
 */
import { addDays, startOfIsoWeek, todayKey, weekKeyOf, type DayKey } from "@/lib/date";
import { getSetting, setSetting, loadSnapshot } from "@/lib/repo";
import { buildTaskViews, type TaskView } from "@/lib/haushalt/board";
import { residents } from "@/lib/haushalt/residents";
import type { CompletionRecord, PersonRecord } from "@/lib/types";

export const WOCHENSTAT_KEY_PREFIX = "wochenstatistik:";

export interface WochenStatistikPerson {
  personId: string;
  name: string;
  done: number;
  points: number;
  /** Wochen in Folge mit mindestens einer erledigten Aufgabe, endet in dieser Woche. */
  streak: number;
}

export interface WochenStatistik {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  people: WochenStatistikPerson[];
  totalDone: number;
  totalPoints: number;
  totalTaler: number;
  topName: string | null;
  topDone: number;
  nextWeek: string[];
  savedAt: string;
}

function bestaetigt(entry: CompletionRecord): boolean {
  return entry.status !== "PENDING" && entry.status !== "REJECTED";
}

function weekStartOfCompletedOn(completedOn: DayKey): DayKey {
  return startOfIsoWeek(completedOn);
}

/** Reine Rechnung für eine Kalenderwoche rund um dayKey. */
export function berechneWochenStatistik(
  completions: CompletionRecord[],
  people: PersonRecord[],
  tasks: TaskView[],
  dayKey: DayKey,
  savedAt: string = new Date().toISOString(),
): WochenStatistik {
  const from = startOfIsoWeek(dayKey);
  const to = addDays(from, 6);
  const weekKey = weekKeyOf(from);
  const active = residents(people);
  const rows = active.map((person) => ({
    personId: person.id,
    name: person.name,
    done: 0,
    points: 0,
    streak: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const entry of completions) {
    if (!bestaetigt(entry)) continue;
    if (entry.completedOn < from || entry.completedOn > to) continue;
    const row = byId.get(entry.personId);
    if (!row) continue;
    row.done += 1;
    row.points += entry.points;
  }

  // Serie: aufeinanderfolgende Wochen mit mindestens einer Erledigung, von der Woche rückwärts.
  for (const row of rows) {
    const weeks = new Set<string>();
    for (const entry of completions) {
      if (!bestaetigt(entry) || entry.personId !== row.personId) continue;
      weeks.add(weekKeyOf(weekStartOfCompletedOn(entry.completedOn)));
    }
    let streak = 0;
    let cursor = from;
    while (weeks.has(weekKeyOf(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -7);
    }
    row.streak = streak;
  }

  const totalDone = rows.reduce((sum, row) => sum + row.done, 0);
  const totalPoints = rows.reduce((sum, row) => sum + row.points, 0);
  const top = [...rows].sort(
    (a, b) => b.done - a.done || b.points - a.points || a.name.localeCompare(b.name, "de"),
  )[0];

  const nextWeek = tasks
    .filter((task) => !task.completedInPeriod && !task.voluntary)
    .sort((a, b) => a.title.localeCompare(b.title, "de"))
    .slice(0, 3)
    .map((task) => task.title);

  return {
    weekKey,
    from,
    to,
    people: rows.map((row) => ({ ...row })),
    totalDone,
    totalPoints,
    totalTaler: totalPoints * 2,
    topName: top && top.done > 0 ? top.name : null,
    topDone: top?.done ?? 0,
    nextWeek,
    savedAt,
  };
}

function parseStatistik(roh: string | null): WochenStatistik | null {
  if (!roh) return null;
  try {
    const parsed = JSON.parse(roh) as WochenStatistik;
    if (!parsed || typeof parsed.weekKey !== "string" || !Array.isArray(parsed.people)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function ladeWochenStatistik(weekKey: string): Promise<WochenStatistik | null> {
  const roh = await getSetting(`${WOCHENSTAT_KEY_PREFIX}${weekKey}`);
  return parseStatistik(roh);
}

/** Speichert die Woche nur, wenn noch kein Stand existiert (idempotent). */
export async function sichereWochenStatistik(dayKey: DayKey): Promise<WochenStatistik> {
  const weekKey = weekKeyOf(dayKey);
  const vorhanden = await ladeWochenStatistik(weekKey);
  if (vorhanden) return vorhanden;
  const snapshot = await loadSnapshot(dayKey);
  const tasks = buildTaskViews(snapshot);
  const stats = berechneWochenStatistik(snapshot.completions, snapshot.people, tasks, dayKey);
  const nochmal = await ladeWochenStatistik(weekKey);
  if (nochmal) return nochmal;
  await setSetting(`${WOCHENSTAT_KEY_PREFIX}${weekKey}`, JSON.stringify(stats));
  return stats;
}

export interface RueckblickAnsicht {
  stats: WochenStatistik;
  /** Immer true: der Rückblick zeigt ausschließlich gespeicherte Werte. */
  gespeichert: boolean;
  /** true, wenn die Vorwoche gezeigt wird, weil die laufende Woche noch nicht gespeichert ist. */
  vorwoche: boolean;
}

/**
 * Ansicht für den Sonntagsrückblick: laufende Woche, wenn gespeichert; sonst
 * die gespeicherte Vorwoche; sonst die laufende Woche einmal speichern.
 */
export async function ladeRueckblick(tag: DayKey = todayKey()): Promise<RueckblickAnsicht> {
  const weekKey = weekKeyOf(tag);
  const aktuell = await ladeWochenStatistik(weekKey);
  if (aktuell) return { stats: aktuell, gespeichert: true, vorwoche: false };
  const vorwocheKey = weekKeyOf(addDays(startOfIsoWeek(tag), -7));
  const vorwoche = await ladeWochenStatistik(vorwocheKey);
  if (vorwoche) return { stats: vorwoche, gespeichert: true, vorwoche: true };
  const stats = await sichereWochenStatistik(tag);
  return { stats, gespeichert: true, vorwoche: false };
}
