/**
 * Müllkarte für /tag, /haus und /tv/muell – reine Regeln, ohne Datenbank.
 *
 * Datenquelle sind ausschließlich Termine, die der Admin im Verwaltungsbereich
 * einträgt (`WasteAppointment`), und optional ein Rhythmus je Müllart mit
 * Stichtag (`WasteCycle`). Es gibt keine externe API und keine geratenen
 * Termine: Ohne Einträge ist die Karte ehrlich leer.
 */
import {
  addDays,
  diffDays,
  formatLongDate,
  isDayKey,
  weekdayIndex,
  weekdayShort,
  type DayKey,
} from "../date";

export const MUELL_ARTEN = [
  { kind: "rest", label: "Restmüll", short: "Rest", tone: "rest" },
  { kind: "bio", label: "Bioabfall", short: "Bio", tone: "bio" },
  { kind: "papier", label: "Papier", short: "Papier", tone: "papier" },
  { kind: "gelb", label: "Gelber Sack", short: "Gelb", tone: "gelb" },
] as const;

export type MuellArt = (typeof MUELL_ARTEN)[number]["kind"];
export type MuellArtInfo = (typeof MUELL_ARTEN)[number];

export const MUELL_RHYTHMEN = [
  { value: "weekly", label: "Jede Woche", days: 7 },
  { value: "every_2_weeks", label: "Alle 2 Wochen", days: 14 },
  { value: "every_4_weeks", label: "Alle 4 Wochen", days: 28 },
] as const;

export type MuellRhythmus = (typeof MUELL_RHYTHMEN)[number]["value"];

/** So weit rechnet die Karte voraus. */
export const MUELL_HORIZON_DAYS = 120;

export interface MuellTermin {
  kind: MuellArt;
  date: DayKey;
}

export interface MuellRhythmusAngabe {
  kind: MuellArt;
  rhythm: MuellRhythmus;
  startOn: DayKey;
}

export interface MuellTerminView {
  date: DayKey;
  /** "Dienstag" */
  weekday: string;
  /** "Di" */
  weekdayShort: string;
  /** "22.12." */
  dateShort: string;
  /** "Dienstag, 22. Dezember 2026" */
  dateLong: string;
  daysUntil: number;
  /** "Heute" | "Morgen" | "in 3 Tagen" */
  when: string;
  kinds: MuellArtInfo[];
}

export interface MuellArtNext {
  info: MuellArtInfo;
  next: DayKey | null;
}

export interface MuellKarteView {
  dayKey: DayKey;
  /** Alle kommenden Termine im Horizont, nach Datum sortiert. */
  entries: MuellTerminView[];
  next: MuellTerminView | null;
  /** Die Termine nach dem nächsten (höchstens vier). */
  following: MuellTerminView[];
  /** true, sobald mindestens ein Termin oder Rhythmus gepflegt ist. */
  configured: boolean;
  configuredCount: number;
  /** Nächster Termin je Müllart (auch wenn keiner ansteht: null). */
  perKind: MuellArtNext[];
}

const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"] as const;

export function isMuellArt(value: unknown): value is MuellArt {
  return typeof value === "string" && MUELL_ARTEN.some((art) => art.kind === value);
}

export function isMuellRhythmus(value: unknown): value is MuellRhythmus {
  return typeof value === "string" && MUELL_RHYTHMEN.some((r) => r.value === value);
}

export function muellArtInfo(kind: string): MuellArtInfo | null {
  return MUELL_ARTEN.find((art) => art.kind === kind) ?? null;
}

export { weekdayShort };

export function muellRhythmusLabel(rhythm: string): string {
  return MUELL_RHYTHMEN.find((r) => r.value === rhythm)?.label ?? rhythm;
}

export function muellRhythmusDays(rhythm: MuellRhythmus): number {
  return MUELL_RHYTHMEN.find((r) => r.value === rhythm)?.days ?? 0;
}

/** Echtes Kalenderdatum, nicht nur das Format YYYY-MM-DD. */
export function isRealDayKey(value: unknown): value is DayKey {
  return isDayKey(value) && addDays(value, 0) === value;
}

export function weekdayLong(date: DayKey): string {
  return WEEKDAYS[weekdayIndex(date)] ?? weekdayShort(date);
}

export function shortDate(date: DayKey): string {
  return `${date.slice(8, 10)}.${date.slice(5, 7)}.`;
}

export function whenLabel(date: DayKey, dayKey: DayKey): string {
  const days = diffDays(dayKey, date);
  if (days <= 0) return "Heute";
  if (days === 1) return "Morgen";
  return `in ${days} Tagen`;
}

export function toTerminView(date: DayKey, kinds: MuellArtInfo[], dayKey: DayKey): MuellTerminView {
  return {
    date,
    weekday: weekdayLong(date),
    weekdayShort: weekdayShort(date),
    dateShort: shortDate(date),
    dateLong: formatLongDate(date),
    daysUntil: diffDays(dayKey, date),
    when: whenLabel(date, dayKey),
    kinds,
  };
}

/**
 * Alle Termine einer Müllart zwischen `from` und `to` (inklusive): gepflegte
 * Einzeltermine plus – falls vorhanden – aus dem Rhythmus gerechnete Tage.
 * Doppelte Tage zählen einmal.
 */
export function muellDatesForKind(
  kind: MuellArt,
  appointments: readonly MuellTermin[],
  cycles: readonly MuellRhythmusAngabe[],
  from: DayKey,
  to: DayKey,
): DayKey[] {
  if (from > to) return [];
  const dates = new Set<DayKey>();
  for (const termin of appointments) {
    if (termin.kind !== kind) continue;
    if (!isRealDayKey(termin.date)) continue;
    if (termin.date >= from && termin.date <= to) dates.add(termin.date);
  }
  const cycle = cycles.find((entry) => entry.kind === kind);
  if (cycle && isMuellRhythmus(cycle.rhythm) && isRealDayKey(cycle.startOn)) {
    const step = muellRhythmusDays(cycle.rhythm);
    if (step > 0) {
      let first = cycle.startOn;
      if (first < from) {
        const jumps = Math.ceil(diffDays(first, from) / step);
        first = addDays(first, jumps * step);
      }
      for (let date = first; date <= to; date = addDays(date, step)) {
        if (date >= from) dates.add(date);
      }
    }
  }
  return [...dates].sort();
}

function datesByDay(
  appointments: readonly MuellTermin[],
  cycles: readonly MuellRhythmusAngabe[],
  from: DayKey,
  to: DayKey,
): Map<DayKey, MuellArtInfo[]> {
  const byDay = new Map<DayKey, MuellArtInfo[]>();
  for (const art of MUELL_ARTEN) {
    for (const date of muellDatesForKind(art.kind, appointments, cycles, from, to)) {
      const list = byDay.get(date) ?? [];
      list.push(art);
      byDay.set(date, list);
    }
  }
  return byDay;
}

/** Kommende Termine im Fenster [from, to], sortiert nach Datum und Art. */
export function muellTermineBetween(
  appointments: readonly MuellTermin[],
  cycles: readonly MuellRhythmusAngabe[],
  from: DayKey,
  to: DayKey,
  dayKey: DayKey = from,
): MuellTerminView[] {
  const byDay = datesByDay(appointments, cycles, from, to);
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, kinds]) => toTerminView(date, kinds, dayKey));
}

/** Baut die Müllkarte: nächster Termin groß, danach die folgenden. */
export function buildMuellKarte(input: {
  appointments: readonly MuellTermin[];
  cycles: readonly MuellRhythmusAngabe[];
  dayKey: DayKey;
}): MuellKarteView {
  const { dayKey } = input;
  const appointments = input.appointments.filter(
    (entry) => isMuellArt(entry.kind) && isRealDayKey(entry.date),
  );
  const cycles = input.cycles.filter(
    (entry) => isMuellArt(entry.kind) && isMuellRhythmus(entry.rhythm) && isRealDayKey(entry.startOn),
  );
  const to = addDays(dayKey, MUELL_HORIZON_DAYS);
  const entries = muellTermineBetween(appointments, cycles, dayKey, to, dayKey);
  const next = entries[0] ?? null;
  const following = entries.slice(1, 5);
  const configured = appointments.length > 0 || cycles.length > 0;
  const perKind: MuellArtNext[] = MUELL_ARTEN.map((info) => ({
    info,
    next: muellDatesForKind(info.kind, appointments, cycles, dayKey, to)[0] ?? null,
  }));
  return {
    dayKey,
    entries,
    next,
    following,
    configured,
    configuredCount: appointments.length + cycles.length,
    perKind,
  };
}

export type MuellFormatResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Admin-Formular: Müllart und Datum für einen einzelnen Termin. */
export function parseMuellTerminForm(input: {
  kind: unknown;
  date: unknown;
}): MuellFormatResult<MuellTermin> {
  if (!isMuellArt(input.kind)) return { ok: false, error: "Die Müllart fehlt. Wähle eine Müllart." };
  const date = typeof input.date === "string" ? input.date.trim() : "";
  if (!isRealDayKey(date)) return { ok: false, error: "Das Datum fehlt oder ist ungültig. Wähle ein gültiges Datum." };
  return { ok: true, value: { kind: input.kind, date } };
}

/** Admin-Formular: Rhythmus je Müllart mit Stichtag. */
export function parseMuellRhythmusForm(input: {
  kind: unknown;
  rhythm: unknown;
  startOn: unknown;
}): MuellFormatResult<MuellRhythmusAngabe> {
  if (!isMuellArt(input.kind)) return { ok: false, error: "Die Müllart fehlt. Wähle eine Müllart." };
  if (!isMuellRhythmus(input.rhythm)) return { ok: false, error: "Der Rhythmus fehlt. Wähle einen Rhythmus." };
  const startOn = typeof input.startOn === "string" ? input.startOn.trim() : "";
  if (!isRealDayKey(startOn)) return { ok: false, error: "Der Stichtag fehlt oder ist ungültig. Wähle einen gültigen Tag." };
  return { ok: true, value: { kind: input.kind, rhythm: input.rhythm, startOn } };
}

/** Kurzer Hinweis für „Als Nächstes“ auf /tag. */
export function muellHintText(view: MuellKarteView): string {
  if (!view.configured) return "Keine Termine gepflegt";
  if (!view.next) return "Keine kommenden Termine";
  return `${view.next.when} · ${view.next.kinds.map((kind) => kind.label).join(" + ")}`;
}

/** Terminliste als Text, z. B. für den TV-Hinweis. */
export function muellKindsText(termin: { kinds: readonly MuellArtInfo[] }): string {
  return termin.kinds.map((kind) => kind.label).join(" + ");
}

/** Für den Admin: gepflegte Termine lesbar sortieren (Datum, dann Art). */
export function sortMuellTermine<T extends MuellTermin>(appointments: readonly T[]): T[] {
  const order = (kind: string) => MUELL_ARTEN.findIndex((art) => art.kind === kind);
  return [...appointments].sort(
    (a, b) => a.date.localeCompare(b.date) || order(a.kind) - order(b.kind),
  );
}
