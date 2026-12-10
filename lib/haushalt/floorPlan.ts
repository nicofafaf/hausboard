/**
 * Reine Helfer für die Haus-Ansicht: Geschoss-Reihenfolge, Personen mit
 * offenen Punkten und der Tagesfortschritt. Keine Datenbank, keine Zeit –
 * damit lässt sich das Verhalten ohne Browser prüfen.
 */
import type { TaskView } from "./board";

/** Minimaler Ausschnitt einer Aufgabe, den die Helfer brauchen. */
export type TaskLike = Pick<TaskView, "points" | "due" | "completedInPeriod">;

export interface PersonLike {
  id: string;
  name: string;
  avatarSeed?: string | null;
}

export interface PersonOpen {
  id: string;
  name: string;
  points: number;
  seed: string | null;
}

export interface PersonGroup {
  personId: string;
  tasks: TaskLike[];
}

/** Nächstes Geschoss; am Ende geht es wieder von vorn los. */
export function nextFloor(current: string, order: readonly string[]): string {
  if (order.length === 0) return current;
  const index = order.indexOf(current);
  if (index < 0) return order[0];
  return order[(index + 1) % order.length];
}

/** Vorheriges Geschoss; am Anfang geht es wieder ans Ende. */
export function previousFloor(current: string, order: readonly string[]): string {
  if (order.length === 0) return current;
  const index = order.indexOf(current);
  if (index < 0) return order[order.length - 1];
  return order[(index - 1 + order.length) % order.length];
}

/** Kurztext auf einer Raumkachel: Zahl nur, wenn sie etwas sagt. */
export function roomMeta(room: { tasksVisible: boolean; openCount: number }): string {
  if (!room.tasksVisible) return "privat";
  if (room.openCount > 0) return `${room.openCount} offen`;
  return "frei";
}

/** „1 Punkt“ / „12 Punkte“ – nie abgekürzt. */
export function pointsLabel(points: number): string {
  return points === 1 ? "1 Punkt offen" : `${points} Punkte offen`;
}

/**
 * Nur Personen, die wirklich offene Punkte haben. Wer nichts offen hat,
 * erscheint nicht als leeres Kästchen.
 */
export function openPeopleFor(
  groups: readonly PersonGroup[],
  people: readonly PersonLike[],
): PersonOpen[] {
  const personById = new Map(people.map((person) => [person.id, person]));
  const result: PersonOpen[] = [];

  for (const group of groups) {
    const person = personById.get(group.personId);
    if (!person) continue;
    const points = group.tasks
      .filter((task) => task.due && !task.completedInPeriod)
      .reduce((sum, task) => sum + task.points, 0);
    if (points <= 0) continue;
    result.push({ id: person.id, name: person.name, points, seed: person.avatarSeed ?? null });
  }

  return result.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

/** Heute erledigt von heute fällig. */
export function todayProgress(tasks: readonly TaskLike[]): { done: number; total: number } {
  const due = tasks.filter((task) => task.due);
  return {
    done: due.filter((task) => task.completedInPeriod).length,
    total: due.length,
  };
}
