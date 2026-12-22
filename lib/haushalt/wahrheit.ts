/**
 * Eine Wahrheit für alle Zahlen im Haushalt.
 *
 * Diese Datei ist die einzige Stelle, die Punkte, Erwartung und offene
 * Aufgaben ausrechnet. Jede Ansicht – /haus, /abend, /woche, die Startkacheln,
 * die TV-Bühne und die Push-Nachricht – holt ihre Zahlen hier.
 *
 * Feste Regel:
 * - Die Woche läuft Montag 00:00 bis Sonntag 23:59 in Europe/Berlin. Der
 *   TagKey ist ein Berliner Kalendertag; daraus folgen Montag und Sonntag.
 * - Es zählen nur Erledigungen in dieser Woche: bestätigt, automatisch oder
 *   ohne Status. Gemeldete, noch nicht bestätigte zählen nicht.
 * - Offen ist nur, was fällig, nicht erledigt und nicht freiwillig ist.
 * - „Muss heute weg“ heißt: überfällig, täglich oder einmalig.
 * - Erwartung = (Punkte diese Woche + offene Punkte) / Zahl der aktiven
 *   Personen. Die Punkte kommen aus den Aufgaben, kein Festwert.
 *
 * Reine Rechnung, keine Datenbank.
 */
import { endOfIsoWeek, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "./board";
import { residents } from "./residents";

export interface WahrheitPerson {
  personId: string;
  name: string;
  /** Punkte diese Woche. */
  points: number;
  /** Erledigungen diese Woche. */
  done: number;
  /** Punkte heute – eigener Name, eigene Zahl. */
  today: number;
  /** Erledigungen heute. */
  doneToday: number;
  /** Gleichmäßiger Anteil an der Wochenarbeit. */
  expectation: number;
  /** points / expectation; 0 bei leerer Woche. */
  percent: number;
  /** Hat den eigenen Anteil erreicht. */
  above: boolean;
}

export interface WahrheitOpenRow {
  id: string;
  title: string;
  areaName: string;
  points: number;
  overdue: boolean;
  /** Muss heute weg: überfällig, täglich oder einmalig. */
  mustToday: boolean;
  lastCompletedByName: string | null;
  lastCompletedOn: DayKey | null;
}

export interface WahrheitOpen {
  count: number;
  points: number;
  overdue: number;
  mustToday: number;
  /** Überfällig zuerst, dann „muss heute weg“, dann die dicken Aufgaben. */
  rows: WahrheitOpenRow[];
}

export interface Wahrheit {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  people: WahrheitPerson[];
  totalPoints: number;
  expectation: number;
  /** Person mit den meisten Punkten; null, wenn niemand Punkte hat. */
  topId: string | null;
  sentence: string;
  open: WahrheitOpen;
}

/** Was die Wahrheit von einer Erledigung braucht. */
export interface WahrheitCompletion {
  personId: string;
  points: number;
  completedOn: DayKey;
  status?: string;
}

/** Bestätigt, automatisch oder ohne Status – alles andere wartet noch. */
export function settled(status: string | undefined): boolean {
  return status === "CONFIRMED" || status === "AUTO" || status === undefined;
}

/** Ein Satz ohne Fachwort: was ist als Nächstes zu tun. */
export function wahrheitSentence(rows: WahrheitPerson[]): string {
  if (rows.length === 0) return "Noch niemand im Haushalt.";
  if (rows.every((row) => row.percent >= 1)) return "Alle haben ihren Anteil geschafft.";
  const lowest = [...rows].sort(
    (left, right) => left.percent - right.percent || left.name.localeCompare(right.name, "de"),
  )[0];
  if (lowest.points === 0) return `${lowest.name} hat diese Woche noch nichts gemacht.`;
  const missing = Math.max(1, Math.ceil(lowest.expectation - lowest.points));
  return `${lowest.name} hat noch ${missing} ${missing === 1 ? "Punkt" : "Punkte"} vor sich.`;
}

/** Offene Aufgaben mit Punkten, überfällig und „muss heute weg“. */
export function openTruth(tasks: TaskView[]): WahrheitOpen {
  const rows: WahrheitOpenRow[] = tasks
    .filter((task) => task.due && !task.completedInPeriod && !task.voluntary)
    .map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.areaName,
      points: task.points,
      overdue: task.overdue,
      mustToday: task.overdue || task.rhythm.type === "daily" || task.rhythm.type === "once",
      lastCompletedByName: task.lastCompletedByName,
      lastCompletedOn: task.lastCompletedOn,
    }))
    .sort(
      (left, right) =>
        Number(right.mustToday) - Number(left.mustToday) ||
        Number(right.overdue) - Number(left.overdue) ||
        right.points - left.points ||
        left.title.localeCompare(right.title, "de"),
    );

  return {
    count: rows.length,
    points: rows.reduce((sum, row) => sum + row.points, 0),
    overdue: rows.filter((row) => row.overdue).length,
    mustToday: rows.filter((row) => row.mustToday).length,
    rows,
  };
}

export function buildWahrheit(input: {
  people: PersonRecord[];
  completions: WahrheitCompletion[];
  tasks: TaskView[];
  dayKey: DayKey;
}): Wahrheit {
  const from = startOfIsoWeek(input.dayKey);
  const to = endOfIsoWeek(input.dayKey);
  const active = residents(input.people);

  const rows = active.map((person) => ({
    personId: person.id,
    name: person.name,
    points: 0,
    done: 0,
    today: 0,
    doneToday: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const completion of input.completions) {
    if (!settled(completion.status)) continue;
    if (completion.completedOn < from || completion.completedOn > to) continue;
    const row = byId.get(completion.personId);
    if (!row) continue;
    row.points += completion.points;
    row.done += 1;
    if (completion.completedOn === input.dayKey) {
      row.today += completion.points;
      row.doneToday += 1;
    }
  }

  const open = openTruth(input.tasks);
  const earned = rows.reduce((sum, row) => sum + row.points, 0);
  const totalPoints = earned + open.points;
  const expectation = rows.length > 0 ? totalPoints / rows.length : 0;
  const people: WahrheitPerson[] = rows.map((row) => ({
    ...row,
    expectation,
    percent: expectation > 0 ? row.points / expectation : 0,
    above: expectation > 0 && row.points >= expectation,
  }));
  const top = [...people].sort((left, right) => right.points - left.points)[0] ?? null;

  return {
    weekKey: weekKeyOf(input.dayKey),
    from,
    to,
    people,
    totalPoints,
    expectation,
    topId: top && top.points > 0 ? top.personId : null,
    sentence: wahrheitSentence(people),
    open,
  };
}
