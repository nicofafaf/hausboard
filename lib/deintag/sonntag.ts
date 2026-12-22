/**
 * Sonntagsritual (/sonntag und /tv/sonntag): Schrittfolge und Ausblick auf die
 * neue Woche. Die Zahlen selbst kommen aus der bestehenden Taler-Logik
 * (`loadTalerWeek`) und der Geräte-Rotation; hier stehen nur die reinen Regeln.
 */
import {
  addDays,
  endOfIsoWeek,
  isoWeekOf,
  startOfIsoWeek,
  weekKeyOf,
  weekdayIndex,
  type DayKey,
} from "../date";
import { deviceRotationForWeek, type DeviceRotationWeek } from "../haushalt/deviceRotation";
import {
  muellTermineBetween,
  type MuellRhythmusAngabe,
  type MuellTermin,
  type MuellTerminView,
} from "../muell/karte";

export const SONNTAG_STEPS = [
  { id: "abschluss", label: "Abschluss" },
  { id: "rueckblick", label: "Rückblick" },
  { id: "budget", label: "Budget" },
  { id: "ausblick", label: "Ausblick" },
] as const;

export const SONNTAG_STEP_COUNT = SONNTAG_STEPS.length;

/** Liest den Schritt aus der Adresse; alles Unbekannte beginnt bei 0. */
export function parseSonntagStep(raw: unknown): number {
  const value = typeof raw === "string" ? Number(raw) : typeof raw === "number" ? raw : 0;
  if (!Number.isInteger(value) || value < 0 || value >= SONNTAG_STEP_COUNT) return 0;
  return value;
}

export interface SonntagWeekRange {
  weekKey: string;
  weekNumber: number;
  from: DayKey;
  to: DayKey;
}

/** Die neue Woche: die ISO-Woche nach der laufenden. */
/**
 * Tag, dessen Vorwoche das Sonntagsritual abschließt. Am Sonntag ist das die
 * laufende Woche (der Montag danach macht sie zur Vorwoche), sonst die
 * abgelaufene Kalenderwoche – passend zu `ensureWeeklyTalerBonus`.
 */
export function sonntagRitualDay(dayKey: DayKey): DayKey {
  return weekdayIndex(dayKey) === 6 ? addDays(dayKey, 1) : dayKey;
}

export function nextWeekRange(dayKey: DayKey): SonntagWeekRange {
  const monday = addDays(startOfIsoWeek(dayKey), 7);
  const sunday = endOfIsoWeek(monday);
  const { week } = isoWeekOf(monday);
  return { weekKey: weekKeyOf(monday), weekNumber: week, from: monday, to: sunday };
}

export interface SonntagAusblick {
  weekKey: string;
  weekNumber: number;
  from: DayKey;
  to: DayKey;
  rotation: DeviceRotationWeek;
  waste: MuellTerminView[];
}

/** Ausblick auf die neue Woche: Geräte-Rotation und Müll aus den echten Daten. */
export function buildSonntagAusblick(input: {
  dayKey: DayKey;
  appointments: readonly MuellTermin[];
  cycles: readonly MuellRhythmusAngabe[];
}): SonntagAusblick {
  const range = nextWeekRange(input.dayKey);
  return {
    ...range,
    rotation: deviceRotationForWeek(range.from),
    waste: muellTermineBetween(
      input.appointments,
      input.cycles,
      range.from,
      range.to,
      input.dayKey,
    ),
  };
}

/** Kurzer Text für den Sonntags-Hinweis auf /tag und der Startseite. */
export function sonntagHintText(dayKey: DayKey): string | null {
  return weekdayIndex(dayKey) === 6 ? "Sonntagsritual: Woche abschließen und Rückblick" : null;
}
