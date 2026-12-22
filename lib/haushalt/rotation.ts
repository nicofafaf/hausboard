/**
 * Wochenrotation: nico → selina → lukas, bestimmt durch die Kalenderwoche.
 *
 * Wichtig: Die Basis ist immer `(ISO-KW - 1) % Anzahl`. Eine pausierte Person
 * wird beim Auswählen übersprungen, verschiebt die Basis aber nicht – nach dem
 * Urlaub ist sie wieder genau nach Kalenderwoche dran.
 */
import { isoWeekOf, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import { residents } from "./residents";

export interface PauseRecord {
  id: string;
  personId: string;
  startsOn: DayKey;
  endsOn: DayKey | null;
}

/** Ist die Person an diesem Tag pausiert (Urlaub/krank)? */
export function isPausedOn(
  personId: string,
  pauses: PauseRecord[],
  dayKey: DayKey,
): boolean {
  return pauses.some(
    (pause) =>
      pause.personId === personId &&
      pause.startsOn <= dayKey &&
      (pause.endsOn === null || pause.endsOn >= dayKey),
  );
}

/** Aktive Personen in Rotationsreihenfolge (nur wer eine rotationOrder hat). */
export function rotationCandidates(people: PersonRecord[]): PersonRecord[] {
  return residents(people)
    .filter((person) => person.rotationOrder !== null)
    .sort((a, b) => (a.rotationOrder ?? 0) - (b.rotationOrder ?? 0));
}

/** Basis der Rotation: KW 1 → erste Person, KW 2 → zweite, usw. */
export function nominalIndexForWeek(dayKey: DayKey, size: number): number {
  if (size <= 0) return 0;
  return (isoWeekOf(dayKey).week - 1) % size;
}

/** Wer ist in dieser Woche dran? Pausierte Personen werden übersprungen. */
export function assigneeForWeek(
  dayKey: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[],
): PersonRecord | null {
  const order = rotationCandidates(people);
  if (order.length === 0) return null;

  const start = nominalIndexForWeek(dayKey, order.length);
  for (let offset = 0; offset < order.length; offset += 1) {
    const person = order[(start + offset) % order.length];
    if (!isPausedOn(person.id, pauses, dayKey)) return person;
  }
  // Alle pausiert: niemand ist zuständig, aber die Rotation bleibt unverändert.
  return null;
}

export interface RotationState {
  order: PersonRecord[];
  /** Person nach Kalenderwoche, unabhängig von Pausen. */
  nominal: PersonRecord | null;
  /** Tatsächlich zuständige Person (nach Überspringen). */
  assignee: PersonRecord | null;
}

export function rotationState(
  dayKey: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[],
): RotationState {
  const order = rotationCandidates(people);
  const nominal = order.length > 0 ? order[nominalIndexForWeek(dayKey, order.length)] : null;
  return { order, nominal, assignee: assigneeForWeek(dayKey, people, pauses) };
}
