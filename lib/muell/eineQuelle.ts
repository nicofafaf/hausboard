/**
 * Eine Müllquelle: Abfuhrtermine und Rhythmen stehen nur noch in
 * `WasteAppointment` und `WasteCycle`. Diese Datei ist rein (ohne Datenbank):
 *
 * - `expandMuell` erzeugt alle Termine (eingetragene + aus dem Rhythmus) und
 *   wendet Ausnahmen an. Das ist die Sicht der Müllkarte (`/tag`, `/haus`,
 *   `/tv/muell`, `/sonntag`).
 * - `buildLegacySchedules` übersetzt dieselben Daten in die alte Form
 *   (`WasteScheduleView`), damit `/muell`, `/woche`, `/kalender`, TV-Erinnerung,
 *   Push und Kalender-Abo dieselben Tage sehen. Ausnahmen bleiben dort Sache
 *   von `wasteOccurrences`, damit sie nicht doppelt angewendet werden.
 */
import { addDays, type DayKey } from "../date";
import {
  MUELL_ARTEN,
  isMuellArt,
  isRealDayKey,
  muellDatesForKind,
  type MuellArt,
  type MuellRhythmusAngabe,
  type MuellTermin,
} from "./karte";
import type {
  WasteExceptionView,
  WasteKind,
  WasteScheduleView,
} from "../haushalt/waste";

/** Die vier Tonnen, die beide Welten kennen. */
export const MUELL_KINDS: readonly MuellArt[] = MUELL_ARTEN.map((art) => art.kind);

/** Wie weit die alte Form vorausrechnet. */
const LEGACY_HORIZON_DAYS = 400;
/** Wie weit zurück Termine gebraucht werden (Ausnahmen, „noch nicht reingeholt“). */
const LEGACY_PAST_DAYS = 30;

/**
 * Ausnahmen auf eine Terminliste anwenden: „fällt aus“ entfernt den Tag,
 * „verschoben“ setzt ihn auf den neuen Tag. Doppelte Tage zählen einmal.
 */
export function applyMuellExceptions(
  appointments: readonly MuellTermin[],
  exceptions: readonly WasteExceptionView[],
): MuellTermin[] {
  const byKey = new Map<string, WasteExceptionView>();
  for (const exception of exceptions) {
    if (!isMuellArt(exception.kind)) continue;
    byKey.set(`${exception.kind}|${exception.date}`, exception);
  }

  const moved = new Map<string, DayKey>();
  for (const appointment of appointments) {
    if (!isMuellArt(appointment.kind) || !isRealDayKey(appointment.date)) continue;
    const exception = byKey.get(`${appointment.kind}|${appointment.date}`);
    if (!exception) continue;
    if (exception.movedTo === null) {
      moved.set(`${appointment.kind}|${appointment.date}`, "" as DayKey);
    } else if (isRealDayKey(exception.movedTo)) {
      moved.set(`${appointment.kind}|${appointment.date}`, exception.movedTo);
    }
  }

  const seen = new Set<string>();
  const result: MuellTermin[] = [];
  for (const appointment of appointments) {
    if (!isMuellArt(appointment.kind) || !isRealDayKey(appointment.date)) continue;
    const key = `${appointment.kind}|${appointment.date}`;
    let date: DayKey | null = appointment.date;
    if (moved.has(key)) {
      const target = moved.get(key);
      date = target ? target : null;
    }
    if (!date) continue;
    const finalKey = `${appointment.kind}|${date}`;
    if (seen.has(finalKey)) continue;
    seen.add(finalKey);
    result.push({ kind: appointment.kind, date });
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

/**
 * Alle Mülltermine für die Müllkarte: eingetragene Termine und aus dem
 * Rhythmus gerechnete Tage, mit Ausnahmen. Eingetragene Termine schlagen den
 * Rhythmus nicht – beide gelten, doppelte Tage zählen einmal.
 */
export function expandMuell(input: {
  appointments: readonly MuellTermin[];
  cycles: readonly MuellRhythmusAngabe[];
  exceptions?: readonly WasteExceptionView[];
  dayKey: DayKey;
  horizonDays?: number;
}): MuellTermin[] {
  const from = addDays(input.dayKey, -14);
  const to = addDays(input.dayKey, (input.horizonDays ?? 120) + 30);
  const all: MuellTermin[] = [];
  for (const art of MUELL_KINDS) {
    for (const date of muellDatesForKind(art, input.appointments, input.cycles, from, to)) {
      all.push({ kind: art, date });
    }
  }
  return applyMuellExceptions(all, input.exceptions ?? []);
}

/**
 * Die alte Form `WasteScheduleView` aus denselben Terminen. Jede Müllart mit
 * mindestens einem Termin wird eine Liste echter Tage (`source: "API"`), damit
 * `wasteOccurrences` sie wie Termine einer Quelle behandelt.
 */
export function buildLegacySchedules(input: {
  appointments: readonly MuellTermin[];
  cycles: readonly MuellRhythmusAngabe[];
  dayKey: DayKey;
  horizonDays?: number;
}): WasteScheduleView[] {
  const from = addDays(input.dayKey, -LEGACY_PAST_DAYS);
  const to = addDays(input.dayKey, input.horizonDays ?? LEGACY_HORIZON_DAYS);
  const schedules: WasteScheduleView[] = [];
  for (const art of MUELL_KINDS) {
    const dates = muellDatesForKind(art, input.appointments, input.cycles, from, to);
    if (dates.length === 0) continue;
    schedules.push({
      kind: art as WasteKind,
      rhythm: "once",
      startOn: dates[0],
      note: null,
      source: "API",
      terms: dates.map((date) => ({ date, active: true })),
    });
  }
  return schedules;
}
