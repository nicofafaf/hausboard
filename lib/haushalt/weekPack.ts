/**
 * Das Wochenpack: die Wochenaufgaben einer Kalenderwoche, getragen von der
 * Person, die in dieser Woche in der Rotation dran ist. Name und Zeitraum
 * werden einmal berechnet, damit Kalender, Push und Wochenseite dasselbe sagen.
 */
import { startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import type { PauseRecord } from "./rotation";
import { assigneeForWeek } from "./rotation";

export interface WeekPack {
  weekKey: string;
  startsOn: DayKey;
  personId: string | null;
  personName: string | null;
  /** "Wochenpack Selina" – auch für den Kalender. */
  label: string;
}

export function weekPackFor(
  dayKey: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[],
): WeekPack {
  const startsOn = startOfIsoWeek(dayKey);
  const person = assigneeForWeek(startsOn, people, pauses);
  return {
    weekKey: weekKeyOf(dayKey),
    startsOn,
    personId: person?.id ?? null,
    personName: person?.name ?? null,
    label: person ? `Wochenpack ${person.name}` : "Wochenpack",
  };
}
