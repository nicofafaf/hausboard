/**
 * Mythic-Schlüssel: reine Regeln ohne Datenbank.
 *
 * Einen Schlüssel gibt es nur für etwas Echtes:
 * 1. eine abgeschlossene Woche, in der alle drei Bewohner ihren Anteil
 *    geschafft haben (aus echten Erledigungen der Woche je Bewohner), oder
 * 2. den Wochenpokal.
 *
 * Der Wochenpokal hat im Projekt keine Datenquelle. Er bleibt deshalb offen
 * und wird nie erfunden. Fehlen Bewohner- oder Aufgabendaten, bleibt die
 * Bedingung ebenfalls offen.
 *
 * Kein Kauf mit Talern, kein Kauf mit echtem Geld.
 */
import {
  addDays,
  endOfIsoWeek,
  startOfIsoWeek,
  weekKeyOf,
  type DayKey,
} from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "../haushalt/board";
import { buildWahrheit } from "../haushalt/wahrheit";
import { residents } from "../haushalt/residents";

export const MYTHIC_KEY_REASON = {
  weekShare: "woche_anteil",
  weekTrophy: "wochenpokal",
} as const;

export type MythicKeyReason = (typeof MYTHIC_KEY_REASON)[keyof typeof MYTHIC_KEY_REASON];

export const MYTHIC_RESIDENT_COUNT = 3;

export type WeekShareState = "erfuellt" | "offen" | "nicht_erfuellt";

export interface WeekShareResident {
  personId: string;
  name: string;
  points: number;
  done: number;
  expectation: number;
  fulfilled: boolean;
}

export interface WeekShareStatus {
  weekKey: string;
  state: WeekShareState;
  /** Nur true, wenn genau drei Bewohner da sind und alle ihren Anteil haben. */
  granted: boolean;
  sentence: string;
  residents: WeekShareResident[];
  /** Was fehlt oder offen ist; leer, wenn die Bedingung erfüllt ist. */
  missing: string[];
}

/** Die Woche davor (Montag bis Sonntag) für einen beliebigen Tag. */
export function previousWeek(dayKey: DayKey): { weekKey: string; from: DayKey; to: DayKey } {
  const monday = addDays(startOfIsoWeek(dayKey), -7);
  return { weekKey: weekKeyOf(monday), from: monday, to: endOfIsoWeek(monday) };
}

/**
 * Prüft eine Woche: haben alle drei Bewohner ihren Anteil geschafft?
 * Die Zahlen kommen aus derselben Wahrheit wie überall im Haushalt
 * (bestätigte Erledigungen der Woche, offene Punkte, gleicher Anteil).
 */
export function evaluateWeekShare(input: {
  people: PersonRecord[];
  completions: CompletionRecord[];
  tasks: TaskView[];
  dayKey: DayKey;
}): WeekShareStatus {
  const active = residents(input.people);
  const weekKey = weekKeyOf(input.dayKey);
  const wahrheit = buildWahrheit({
    people: active,
    completions: input.completions,
    tasks: input.tasks,
    dayKey: input.dayKey,
  });
  const rows: WeekShareResident[] = wahrheit.people.map((person) => ({
    personId: person.personId,
    name: person.name,
    points: person.points,
    done: person.done,
    expectation: Math.round(person.expectation * 10) / 10,
    fulfilled: person.above,
  }));

  const missing: string[] = [];
  if (active.length < MYTHIC_RESIDENT_COUNT) {
    missing.push(`Bewohnerdaten unvollständig (${active.length} von ${MYTHIC_RESIDENT_COUNT})`);
  } else if (active.length > MYTHIC_RESIDENT_COUNT) {
    missing.push(`Mehr als ${MYTHIC_RESIDENT_COUNT} Bewohner eingetragen`);
  }
  const withoutData =
    wahrheit.people.length === 0 ||
    wahrheit.expectation <= 0 ||
    wahrheit.people.every((person) => person.done === 0);
  if (withoutData) missing.push("Keine erledigten Aufgaben in dieser Woche");

  if (missing.length > 0) {
    return {
      weekKey,
      state: "offen",
      granted: false,
      sentence: `Offen: ${missing.join(" · ")}.`,
      residents: rows,
      missing,
    };
  }

  const allDone = rows.length === MYTHIC_RESIDENT_COUNT && rows.every((row) => row.fulfilled);
  if (allDone) {
    return {
      weekKey,
      state: "erfuellt",
      granted: true,
      sentence: `Alle drei Bewohner haben in ${weekKey} ihren Anteil geschafft.`,
      residents: rows,
      missing: [],
    };
  }
  const openRows = rows
    .filter((row) => !row.fulfilled)
    .map((row) => `${row.name} (${row.points} von ${row.expectation} Punkten)`);
  return {
    weekKey,
    state: "nicht_erfuellt",
    granted: false,
    sentence: `Nicht geschafft in ${weekKey}: ${openRows.join(", ")}.`,
    residents: rows,
    missing: openRows,
  };
}

/**
 * Der Wochenpokal ist als eigene Quelle nicht im Projekt vorhanden.
 * Deshalb bleibt er ehrlich offen.
 */
export const WEEK_TROPHY_STATUS = {
  state: "offen" as const,
  sentence: "Wochenpokal: offen (keine Quelle hinterlegt).",
};
