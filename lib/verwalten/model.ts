/**
 * „Verwalten“: die vier Blöcke als reine Daten. Keine Datenbank, keine Uhr.
 * Personen, Räume, Aufgaben und Zugang – jede Zahl kommt von außen, damit die
 * Seite prüfbar bleibt.
 */
import { isAdmin, type Viewer } from "../access";

export interface ManagePersonRow {
  id: string;
  name: string;
  role: string;
  photo: string | null;
  /** Punkte diese Woche. */
  points: number;
  /** Gleichmäßiger Anteil an der Wochenarbeit. */
  expectation: number;
}

export interface ManageRoomRow {
  id: string;
  name: string;
  floor: string;
  type: string;
  ownerIds: string[];
  /** Aufgaben, die an diesem Raum hängen (auch archivierte). */
  taskCount: number;
}

export const MANAGE_BLOCKS = [
  { id: "personen", title: "Personen" },
  { id: "raeume", title: "Räume" },
  { id: "aufgaben", title: "Aufgaben" },
  { id: "zugang", title: "Zugang" },
] as const;

export type ManageBlockId = (typeof MANAGE_BLOCKS)[number]["id"];

/** Nur der Admin öffnet diese Seite. */
export function canOpenManage(viewer: Viewer | null): boolean {
  return isAdmin(viewer);
}

/** Zeilen für den Block Personen; der Admin steht oben, dann nach Name. */
export function managePeople(
  people: { id: string; name: string; role: string; photo: string | null }[],
  fairness: { people: { personId: string; points: number; expectation: number }[] },
): ManagePersonRow[] {
  const byId = new Map(fairness.people.map((row) => [row.personId, row]));
  return people
    .map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      photo: person.photo,
      points: byId.get(person.id)?.points ?? 0,
      expectation: byId.get(person.id)?.expectation ?? 0,
    }))
    .sort(
      (left, right) =>
        Number(right.role === "ADMIN") - Number(left.role === "ADMIN") ||
        left.name.localeCompare(right.name, "de"),
    );
}

/** Räume mit der Zahl der Aufgaben daran. */
export function manageRooms(
  areas: { id: string; name: string; floor: string; type: string; ownerIds: string[] }[],
  tasks: { areaId: string }[],
): ManageRoomRow[] {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    counts.set(task.areaId, (counts.get(task.areaId) ?? 0) + 1);
  }
  return areas.map((area) => ({
    ...area,
    taskCount: counts.get(area.id) ?? 0,
  }));
}

/** Ein Raum mit Aufgaben bleibt stehen; erst die Aufgaben löschen. */
export function roomDeleteBlocked(taskCount: number): string | null {
  if (taskCount <= 0) return null;
  return taskCount === 1
    ? "Der Raum hat noch eine Aufgabe. Erst die Aufgabe löschen."
    : `Der Raum hat noch ${taskCount} Aufgaben. Erst die Aufgaben löschen.`;
}

/** „Nico, Selina, Lukas haben einen Code.“ – nur Namen, nie ein Code. */
export function accessSentence(people: { name: string; hasCode: boolean }[]): string {
  const withCode = people.filter((person) => person.hasCode).map((person) => person.name);
  const without = people.filter((person) => !person.hasCode).map((person) => person.name);
  if (withCode.length === 0) return "Noch hat niemand einen Code.";
  const head = `${withCode.join(", ")} ${withCode.length === 1 ? "hat" : "haben"} einen Code.`;
  if (without.length === 0) return head;
  return `${head} ${without.join(", ")} ${without.length === 1 ? "hat" : "haben"} noch keinen.`;
}
