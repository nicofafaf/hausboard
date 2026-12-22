/**
 * Feste Geräte-Rotation für genau drei Personen:
 * jede Woche macht eine Person die Spülmaschine, eine andere die Wäsche,
 * die dritte hat beide frei. Danach rotiert es im 3-Wochen-Takt weiter.
 *
 * Die Besetzung steht in data/tasks.json unter `deviceRotation`; hier wird
 * nur gerechnet. Grundlage ist die ISO-Kalenderwoche, damit die Rotation
 * unabhängig von Pausen oder Erledigungen fest bleibt.
 */
import catalogJson from "../../data/tasks.json";
import { isoWeekOf, weekKeyOf, type DayKey } from "../date";
import type { Catalog } from "../catalog";

export interface DeviceDuty {
  id: string;
  name: string;
}

export interface DeviceRotationConfig {
  people: string[];
  duties: DeviceDuty[];
  cycleWeeks: number;
}

export interface DeviceRotationEntry {
  dutyId: string;
  dutyName: string;
  personId: string;
  personName: string;
}

export interface DeviceRotationWeek {
  weekKey: string;
  weekNumber: number;
  /** Position im 3-Wochen-Takt, 0 bis 2. */
  cycleIndex: number;
  entries: DeviceRotationEntry[];
  free: { personId: string; personName: string };
}

function loadConfig(): DeviceRotationConfig {
  const catalog = catalogJson as unknown as Catalog;
  const config = catalog.deviceRotation;
  if (!config) throw new Error("data/tasks.json: deviceRotation fehlt.");
  return config;
}

export function deviceRotationConfig(): DeviceRotationConfig {
  return loadConfig();
}

function personNames(): Record<string, string> {
  const catalog = catalogJson as unknown as Catalog;
  return Object.fromEntries(catalog.people.map((person) => [person.id, person.name]));
}

/** Besetzung für eine Woche: Aufgaben der Reihe nach, Rest ist frei. */
export function deviceRotationForWeek(dayKey: DayKey): DeviceRotationWeek {
  const config = loadConfig();
  const names = personNames();
  const people = config.people;
  if (people.length !== config.cycleWeeks) {
    throw new Error("deviceRotation: people und cycleWeeks müssen gleich sein.");
  }
  if (config.duties.length >= people.length) {
    throw new Error("deviceRotation: es muss mindestens eine Person frei bleiben.");
  }

  const { week } = isoWeekOf(dayKey);
  const cycleIndex = ((week - 1) % config.cycleWeeks + config.cycleWeeks) % config.cycleWeeks;

  const entries: DeviceRotationEntry[] = config.duties.map((duty, offset) => {
    const personId = people[(cycleIndex + offset) % people.length];
    return {
      dutyId: duty.id,
      dutyName: duty.name,
      personId,
      personName: names[personId] ?? personId,
    };
  });

  const busy = new Set(entries.map((entry) => entry.personId));
  const freeId = people.find((personId) => !busy.has(personId)) ?? people[0];

  return {
    weekKey: weekKeyOf(dayKey),
    weekNumber: week,
    cycleIndex,
    entries,
    free: { personId: freeId, personName: names[freeId] ?? freeId },
  };
}
