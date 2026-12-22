/**
 * Anzeige-Form des Wochenzugs für TV, Handy, /woche und /haus. Reine Funktion:
 * aus dem gespeicherten Lauf werden Personen, Aufgaben, Punkte und die
 * unveränderte Geräte-Rotation.
 */
import { formatWeekRange, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import { residents } from "../haushalt/residents";
import { deviceRotationForWeek, type DeviceRotationWeek } from "../haushalt/deviceRotation";
import { DRAW_RUN_LIMIT } from "./fairness";

export interface ZugTaskView {
  taskId: string;
  title: string;
  points: number;
  scope: "SHARED" | "PRIVATE";
}

export interface ZugPersonView {
  personId: string;
  name: string;
  points: number;
  tasks: ZugTaskView[];
  /** Spülmaschine, Waschmaschine oder Frei – aus der festen Geräte-Rotation. */
  duty: string;
  /** true, wenn die Person diese Woche ein Gerät hat (nicht frei). */
  hasDuty: boolean;
}

export interface ZugView {
  weekKey: string;
  weekNumber: number;
  weekRange: string;
  drawId: string | null;
  run: number;
  runsUsed: number;
  canRestart: boolean;
  createdAt: string | null;
  createdByName: string | null;
  people: ZugPersonView[];
  rotation: DeviceRotationWeek;
  /** Größter Punkteabstand zwischen zwei Personen; 0 ohne Zug. */
  spread: number;
}

export interface WeekDrawRecord {
  id: string;
  weekKey: string;
  run: number;
  seed: string;
  createdBy: string | null;
  createdAt: string;
  assignments: {
    taskId: string;
    personId: string;
    title: string;
    points: number;
    scope: string;
    sortOrder: number;
  }[];
}

export function buildZugView(params: {
  dayKey: DayKey;
  people: PersonRecord[];
  draw: WeekDrawRecord | null;
  runsUsed: number;
  rotation?: DeviceRotationWeek;
}): ZugView {
  const { dayKey, draw } = params;
  const rotation = params.rotation ?? deviceRotationForWeek(dayKey);
  const active = residents(params.people)
    .slice()
    .sort((a, b) => {
      const orderA = a.rotationOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.rotationOrder ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name, "de");
    });

  const nameById = new Map(params.people.map((person) => [person.id, person.name]));
  const dutyByPerson = new Map<string, string>();
  for (const entry of rotation.entries) dutyByPerson.set(entry.personId, entry.dutyName);
  dutyByPerson.set(rotation.free.personId, "Frei");

  const people: ZugPersonView[] = active.map((person) => {
    const own = draw
      ? draw.assignments
          .filter((entry) => entry.personId === person.id)
          .slice()
          .sort((a, b) => {
            const scopeRank = (scope: string) => (scope === "SHARED" ? 0 : 1);
            return (
              scopeRank(a.scope) - scopeRank(b.scope) ||
              b.points - a.points ||
              a.title.localeCompare(b.title, "de") ||
              a.taskId.localeCompare(b.taskId)
            );
          })
      : [];
    const duty = dutyByPerson.get(person.id) ?? "Frei";
    return {
      personId: person.id,
      name: person.name,
      points: own.reduce((sum, entry) => sum + entry.points, 0),
      tasks: own.map((entry) => ({
        taskId: entry.taskId,
        title: entry.title,
        points: entry.points,
        scope: entry.scope === "PRIVATE" ? "PRIVATE" : "SHARED",
      })),
      duty,
      hasDuty: duty !== "Frei",
    };
  });

  const values = people.map((person) => person.points);
  const spread = draw && values.length > 0 ? Math.max(...values) - Math.min(...values) : 0;
  const runsUsed = Math.max(draw?.run ?? 0, params.runsUsed);

  return {
    weekKey: draw?.weekKey ?? "",
    weekNumber: rotation.weekNumber,
    weekRange: formatWeekRange(dayKey),
    drawId: draw?.id ?? null,
    run: draw?.run ?? 0,
    runsUsed,
    canRestart: Boolean(draw) && runsUsed < DRAW_RUN_LIMIT,
    createdAt: draw?.createdAt ?? null,
    createdByName: draw?.createdBy ? (nameById.get(draw.createdBy) ?? null) : null,
    people,
    rotation,
    spread,
  };
}

/** Nur die gemeinsamen Zuteilungen als Karte Aufgabe → Person. */
export function drawAssigneeMap(draw: WeekDrawRecord | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!draw) return map;
  for (const entry of draw.assignments) {
    if (entry.scope === "SHARED") map[entry.taskId] = entry.personId;
  }
  return map;
}

/** Kurzer Text für Ansagen: „Nico 17 · Selina 17 · Lukas 17 Punkte“. */
export function zugPointsLine(view: ZugView): string {
  return view.people.map((person) => `${person.name} ${person.points}`).join(" · ");
}
