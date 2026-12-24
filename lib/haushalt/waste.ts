/**
 * Müllplan ohne externe Gemeinde-API. Jede Müllart hat einen Rhythmus und
 * einen bekannten Starttermin; daraus werden die nächsten Abholtage berechnet.
 * Reine Datumslogik, damit sie unabhängig von der Oberfläche testbar bleibt.
 */
import {
  addDays,
  diffDays,
  formatLongMonth,
  isDayKey,
  weekdayIndex,
  weekdayShort,
  type DayKey,
} from "../date";

export const WASTE_TYPES = [
  { kind: "rest", label: "Restmüll", short: "Rest", tone: "rest" },
  { kind: "bio", label: "Bioabfall", short: "Bio", tone: "bio" },
  { kind: "papier", label: "Papier & Karton", short: "Papier", tone: "papier" },
  { kind: "gelb", label: "Gelbe Tonne", short: "Gelb", tone: "gelb" },
  { kind: "schadstoff", label: "Schadstoffe", short: "Schadstoff", tone: "schadstoff" },
  { kind: "sonstiges", label: "Sonstiges", short: "Sonstiges", tone: "sonstiges" },
] as const;

export type WasteKind = (typeof WASTE_TYPES)[number]["kind"];

export const WASTE_RHYTHMS = [
  { value: "weekly", label: "Jede Woche", days: 7 },
  { value: "every_2_weeks", label: "Alle 2 Wochen", days: 14 },
  { value: "every_4_weeks", label: "Alle 4 Wochen", days: 28 },
  { value: "once", label: "Einmalig", days: 0 },
] as const;

export type WasteRhythm = (typeof WASTE_RHYTHMS)[number]["value"];

/** Ein echter Termin aus einer externen Quelle, mit Aktiv-Kennzeichen. */
export interface WasteTerm {
  date: DayKey;
  active: boolean;
}

export interface WasteScheduleView {
  kind: WasteKind;
  rhythm: WasteRhythm;
  startOn: DayKey;
  note: string | null;
  /** MANUAL = aus dem Rhythmus gerechnet, API = echte Termine. */
  source?: "MANUAL" | "API";
  /** Nur bei source "API": die Termine der Quelle, inklusive entfallener. */
  terms?: WasteTerm[] | null;
}

export interface WasteConfirmationView {
  kind: WasteKind;
  date: DayKey;
  putOutAt: string | null;
  putOutByName: string | null;
  broughtInAt: string | null;
  broughtInByName: string | null;
  /** Zusage vor dem Termin („ich stelle sie raus“). */
  claimedAt?: string | null;
  claimedByName?: string | null;
  claimedByPersonId?: string | null;
}

export interface WasteExceptionView {
  kind: WasteKind;
  /** Der reguläre Rhythmus-Termin. */
  date: DayKey;
  /** Neuer Termin; `null` bedeutet: fällt aus. */
  movedTo: DayKey | null;
}

export interface WastePickup {
  kind: WasteKind;
  label: string;
  short: string;
  tone: string;
  date: DayKey;
  daysUntil: number;
  confirmation: WasteConfirmationView | null;
  /** Gesetzt, wenn dieser Termin von einem anderen Tag verschoben wurde. */
  movedFrom: DayKey | null;
}

export interface WasteEntry {
  kind: WasteKind;
  label: string;
  short: string;
  tone: string;
  schedule: WasteScheduleView | null;
  next: WastePickup | null;
  upcoming: WastePickup[];
}

export interface WasteView {
  entries: WasteEntry[];
  /** Der früheste Termin; bleibt für einzelne Aufrufer erhalten. */
  next: WastePickup | null;
  nextDate: DayKey | null;
  /** Alle Müllarten am frühesten Termin, z. B. Restmüll und Gelbe Tonne. */
  nextPickups: WastePickup[];
  upcoming: WastePickup[];
  configuredCount: number;
}

export const WASTE_EXCEPTION_MODES = [
  { value: "moved", label: "Verschoben auf" },
  { value: "cancelled", label: "Fällt aus" },
] as const;

export type WasteExceptionMode = (typeof WASTE_EXCEPTION_MODES)[number]["value"];

export interface WasteExceptionInput {
  kind: WasteKind;
  date: DayKey;
  movedTo: DayKey | null;
}

export function parseWasteExceptionForm(
  formData: FormData,
): { ok: true; value: WasteExceptionInput } | { ok: false; error: string } {
  const kind = formData.get("kind");
  const date = formData.get("date");
  const mode = formData.get("mode");
  const movedTo = formData.get("movedTo");

  if (!isWasteKind(kind)) return { ok: false, error: "Die Müllart fehlt. Wähle eine Müllart." };
  if (typeof date !== "string" || !isDayKey(date) || addDays(date, 0) !== date) {
    return { ok: false, error: "Der ursprüngliche Abholtag fehlt. Wähle ihn." };
  }
  if (mode !== "moved" && mode !== "cancelled") {
    return { ok: false, error: "Die Entscheidung fehlt. Wähle, ob der Termin verschoben wird oder ausfällt." };
  }
  if (mode === "cancelled") {
    return { ok: true, value: { kind, date, movedTo: null } };
  }
  if (typeof movedTo !== "string" || !isDayKey(movedTo) || addDays(movedTo, 0) !== movedTo) {
    return { ok: false, error: "Der neue Abholtag fehlt. Wähle ihn." };
  }
  if (movedTo === date) {
    return { ok: false, error: "Der neue Termin muss sich vom ursprünglichen unterscheiden." };
  }
  return { ok: true, value: { kind, date, movedTo } };
}

export function parseWasteForm(formData: FormData):
  | { ok: true; value: WasteScheduleView }
  | { ok: false; error: string } {
  const kind = formData.get("kind");
  const rhythm = formData.get("rhythm");
  const startOn = formData.get("startOn");
  const note = formData.get("note");

  if (!isWasteKind(kind)) return { ok: false, error: "Die Müllart fehlt. Wähle eine Müllart." };
  if (!isWasteRhythm(rhythm)) return { ok: false, error: "Der Rhythmus fehlt. Wähle einen Rhythmus." };
  if (typeof startOn !== "string" || !isDayKey(startOn) || addDays(startOn, 0) !== startOn) {
    return { ok: false, error: "Der Abholtag fehlt oder ist ungültig. Wähle einen gültigen Tag." };
  }
  if (typeof note === "string" && note.trim().length > 120) {
    return { ok: false, error: "Die Notiz ist zu lang (max. 120 Zeichen)." };
  }

  return {
    ok: true,
    value: {
      kind,
      rhythm,
      startOn,
      note: typeof note === "string" && note.trim() ? note.trim() : null,
    },
  };
}

export function wasteType(kind: string) {
  return WASTE_TYPES.find((type) => type.kind === kind) ?? null;
}

/** Schadstoffe gehen zur Sammelstelle – anderer Vorlauf als die Tonnen. */
export function isHazardousWaste(kind: WasteKind): boolean {
  return kind === "schadstoff";
}

/** Liest die gespeicherten echten Termine; kaputtes JSON ergibt eine leere Liste. */
export function parseWasteTerms(raw: string | null | undefined): WasteTerm[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const terms: WasteTerm[] = [];
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) continue;
    const date = (entry as { date?: unknown }).date;
    if (typeof date !== "string" || !isDayKey(date)) continue;
    terms.push({ date, active: (entry as { active?: unknown }).active !== false });
  }
  return terms.sort((a, b) => a.date.localeCompare(b.date));
}

export function isWasteKind(value: unknown): value is WasteKind {
  return typeof value === "string" && WASTE_TYPES.some((type) => type.kind === value);
}

export function isWasteRhythm(value: unknown): value is WasteRhythm {
  return typeof value === "string" && WASTE_RHYTHMS.some((rhythm) => rhythm.value === value);
}

export function rhythmDays(rhythm: WasteRhythm): number {
  return WASTE_RHYTHMS.find((item) => item.value === rhythm)?.days ?? 0;
}

export function rhythmLabel(rhythm: WasteRhythm): string {
  return WASTE_RHYTHMS.find((item) => item.value === rhythm)?.label ?? rhythm;
}

function rhythmStep(schedule: WasteScheduleView): number {
  return schedule.rhythm === "once" ? 0 : rhythmDays(schedule.rhythm);
}

/**
 * Nächster Termin am oder nach `today`. Bei einmaligen Terminen gibt es nach
 * dem Tag keinen nächsten mehr (`null`).
 */
export function nextWastePickup(
  schedule: WasteScheduleView,
  today: DayKey,
): DayKey | null {
  if (!isDayKey(schedule.startOn)) return null;
  const step = rhythmStep(schedule);
  if (step === 0) return schedule.startOn >= today ? schedule.startOn : null;

  const offset = diffDays(schedule.startOn, today);
  if (offset <= 0) return schedule.startOn;
  const jumps = Math.ceil(offset / step);
  return addDays(schedule.startOn, jumps * step);
}

export function upcomingWastePickups(
  schedule: WasteScheduleView,
  today: DayKey,
  count = 4,
): DayKey[] {
  const first = nextWastePickup(schedule, today);
  if (!first) return [];
  const step = rhythmStep(schedule);
  if (step === 0) return [first];
  return Array.from({ length: count }, (_, index) => addDays(first, index * step));
}

export function pickupFor(
  kind: WasteKind,
  schedule: WasteScheduleView,
  date: DayKey,
  today: DayKey,
  confirmation: WasteConfirmationView | null = null,
  movedFrom: DayKey | null = null,
): WastePickup {
  const type = wasteType(kind);
  return {
    kind,
    label: type?.label ?? kind,
    short: type?.short ?? kind,
    tone: type?.tone ?? "sonstiges",
    date,
    daysUntil: diffDays(today, date),
    confirmation,
    movedFrom,
  };
}

function confirmationFor(
  confirmations: WasteConfirmationView[],
  kind: WasteKind,
  date: DayKey,
): WasteConfirmationView | null {
  return confirmations.find((entry) => entry.kind === kind && entry.date === date) ?? null;
}

/** Alle Rhythmus-Termine einer Müllart zwischen zwei Tagen (inklusive). */
export function wasteScheduleDates(
  schedule: WasteScheduleView,
  from: DayKey,
  to: DayKey,
): DayKey[] {
  if (from > to) return [];
  // Echte Termine schlagen den Rhythmus: Sie kommen aus der Quelle und werden
  // dort gepflegt, nicht hier gerechnet.
  if (schedule.terms && schedule.terms.length > 0) {
    return schedule.terms
      .filter((term) => term.active && term.date >= from && term.date <= to)
      .map((term) => term.date)
      .sort();
  }
  if (!isDayKey(schedule.startOn)) return [];
  const step = rhythmStep(schedule);
  if (step === 0) {
    return schedule.startOn >= from && schedule.startOn <= to ? [schedule.startOn] : [];
  }
  const first = nextWastePickup(schedule, from);
  if (!first || first > to) return [];
  const dates: DayKey[] = [];
  for (let date = first; date <= to; date = addDays(date, step)) dates.push(date);
  return dates;
}

export interface WasteOccurrence {
  kind: WasteKind;
  /** Tatsächlicher Termin nach Ausnahmen. */
  date: DayKey;
  /** Ursprünglicher Rhythmus-Termin. */
  originalDate: DayKey;
  movedFrom: DayKey | null;
}

/**
 * Termine einer Müllart in einem Fenster um heute, inklusive Ausnahmen:
 * ausgefallene Termine fehlen, verschobene erscheinen am neuen Tag.
 * Der Rhythmus selbst bleibt unangetastet.
 */
export function wasteOccurrences(
  schedule: WasteScheduleView,
  today: DayKey,
  exceptions: WasteExceptionView[] = [],
  horizonDays = 120,
): WasteOccurrence[] {
  const from = addDays(today, -14);
  const to = addDays(today, horizonDays);
  const byDate = new Map(
    exceptions
      .filter((entry) => entry.kind === schedule.kind)
      .map((entry) => [entry.date, entry]),
  );
  const seen = new Set<DayKey>();
  const occurrences: WasteOccurrence[] = [];
  for (const originalDate of wasteScheduleDates(schedule, from, to)) {
    const exception = byDate.get(originalDate);
    if (exception && exception.movedTo === null) continue;
    const date = exception?.movedTo ?? originalDate;
    if (date < from || date > to || seen.has(date)) continue;
    seen.add(date);
    occurrences.push({
      kind: schedule.kind,
      date,
      originalDate,
      movedFrom: exception?.movedTo ? originalDate : null,
    });
  }
  return occurrences.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Verschiebt alle folgenden Termine einer Müllart um denselben Abstand – für
 * die Fälle, in denen die Gemeinde den ganzen Plan um einen Tag schiebt.
 * Bestehende Ausnahmen werden nicht überschrieben.
 */
export function shiftFollowingExceptions(
  schedule: WasteScheduleView,
  fromDate: DayKey,
  deltaDays: number,
  existing: WasteExceptionView[] = [],
  count = 6,
): WasteExceptionInput[] {
  if (deltaDays === 0) return [];
  const later = wasteScheduleDates(schedule, addDays(fromDate, 1), addDays(fromDate, 220))
    .filter((date) => !existing.some((entry) => entry.kind === schedule.kind && entry.date === date))
    .slice(0, count);
  return later.map((date) => ({
    kind: schedule.kind,
    date,
    movedTo: addDays(date, deltaDays),
  }));
}

export function wastePickupsOn(
  rows: WasteScheduleView[],
  date: DayKey,
  confirmations: WasteConfirmationView[] = [],
  exceptions: WasteExceptionView[] = [],
): WastePickup[] {
  return WASTE_TYPES.flatMap((type) => {
    const schedule = rows.find((row) => row.kind === type.kind);
    if (!schedule) return [];
    const occurrence = wasteOccurrences(schedule, date, exceptions).find(
      (entry) => entry.date === date,
    );
    if (!occurrence) return [];
    return [
      pickupFor(
        type.kind,
        schedule,
        date,
        date,
        confirmationFor(confirmations, type.kind, date),
        occurrence.movedFrom,
      ),
    ];
  });
}

export function wasteLabelText(pickups: WastePickup[]): string {
  return pickups.map((pickup) => pickup.label).join(" + ");
}

export function pickupFromConfirmation(
  confirmation: WasteConfirmationView,
  today: DayKey,
): WastePickup {
  const type = wasteType(confirmation.kind);
  return {
    kind: confirmation.kind,
    label: type?.label ?? confirmation.kind,
    short: type?.short ?? confirmation.kind,
    tone: type?.tone ?? "sonstiges",
    date: confirmation.date,
    daysUntil: diffDays(today, confirmation.date),
    confirmation,
    movedFrom: null,
  };
}

/**
 * Rausgestellte Tonnen, die noch nicht wieder reingeholt wurden – auch ein
 * paar Tage später. Genau die Fälle, die sonst still vergessen werden.
 */
export function staleWastePickups(
  confirmations: WasteConfirmationView[],
  today: DayKey,
  days = 7,
): WastePickup[] {
  return confirmations
    .filter(
      (confirmation) =>
        confirmation.date < today &&
        confirmation.date >= addDays(today, -days) &&
        Boolean(confirmation.putOutAt) &&
        !confirmation.broughtInAt,
    )
    .map((confirmation) => pickupFromConfirmation(confirmation, today));
}

function kindOrder(kind: WasteKind): number {
  return WASTE_TYPES.findIndex((type) => type.kind === kind);
}

export function buildWasteView(
  rows: WasteScheduleView[],
  today: DayKey,
  confirmations: WasteConfirmationView[] = [],
  exceptions: WasteExceptionView[] = [],
): WasteView {
  const entries: WasteEntry[] = WASTE_TYPES.map((type) => {
    const schedule = rows.find((row) => row.kind === type.kind) ?? null;
    const occurrences = schedule
      ? wasteOccurrences(schedule, today, exceptions).filter((entry) => entry.date >= today)
      : [];
    const next = schedule && occurrences[0]
      ? pickupFor(
          type.kind,
          schedule,
          occurrences[0].date,
          today,
          confirmationFor(confirmations, type.kind, occurrences[0].date),
          occurrences[0].movedFrom,
        )
      : null;
    const upcoming = schedule
      ? occurrences.slice(0, 4).map((occurrence) =>
          pickupFor(
            type.kind,
            schedule,
            occurrence.date,
            today,
            confirmationFor(confirmations, type.kind, occurrence.date),
            occurrence.movedFrom,
          ),
        )
      : [];
    return {
      kind: type.kind,
      label: type.label,
      short: type.short,
      tone: type.tone,
      schedule,
      next,
      upcoming,
    };
  });

  const withDates = entries.filter((entry): entry is WasteEntry & { next: WastePickup } =>
    Boolean(entry.next),
  );
  const nextDate =
    withDates.length > 0
      ? [...withDates]
          .sort(
            (a, b) =>
              a.next.daysUntil - b.next.daysUntil || a.next.label.localeCompare(b.next.label),
          )[0].next.date
      : null;
  const nextPickups = nextDate
    ? withDates
        .filter((entry) => entry.next.date === nextDate)
        .map((entry) => entry.next)
    : [];
  const next = nextPickups[0] ?? null;

  const upcoming = entries
    .flatMap((entry) => entry.upcoming)
    .sort((a, b) => a.date.localeCompare(b.date) || kindOrder(a.kind) - kindOrder(b.kind))
    .slice(0, 10);

  return {
    entries,
    next,
    nextDate,
    nextPickups,
    upcoming,
    configuredCount: entries.filter((entry) => entry.schedule !== null).length,
  };
}

/** Alle Abholungen zwischen zwei Tagen (inklusive), sortiert. */
export function wastePickupsBetween(
  rows: WasteScheduleView[],
  from: DayKey,
  to: DayKey,
  today: DayKey,
  confirmations: WasteConfirmationView[] = [],
  exceptions: WasteExceptionView[] = [],
): WastePickup[] {
  return rows
    .flatMap((schedule) =>
      wasteOccurrences(schedule, today, exceptions, Math.max(0, diffDays(today, to)) + 1)
        .filter((occurrence) => occurrence.date >= from && occurrence.date <= to)
        .map((occurrence) =>
          pickupFor(
            schedule.kind,
            schedule,
            occurrence.date,
            today,
            confirmationFor(confirmations, schedule.kind, occurrence.date),
            occurrence.movedFrom,
          ),
        ),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || kindOrder(a.kind) - kindOrder(b.kind));
}

export interface WasteMonthDay {
  /** `null` = Platzhalter vor oder nach dem Monat. */
  date: DayKey | null;
  dayOfMonth: number | null;
  isToday: boolean;
  pickups: WastePickup[];
}

export interface WasteMonthView {
  monthKey: string;
  label: string;
  weeks: WasteMonthDay[][];
  pickupCount: number;
}

/**
 * Kalender-Monat mit den Abholungen ab heute. Vergangene Tage des laufenden
 * Monats bleiben leer – dort ist nichts mehr zu planen.
 */
export function buildWasteMonth(
  monthKey: string,
  rows: WasteScheduleView[],
  today: DayKey,
  confirmations: WasteConfirmationView[] = [],
  exceptions: WasteExceptionView[] = [],
): WasteMonthView {
  const monthStart = `${monthKey}-01` as DayKey;
  const byDate = new Map<DayKey, WastePickup[]>();
  let pickupCount = 0;
  for (const schedule of rows) {
    const horizon = Math.max(0, diffDays(today, monthStart)) + 31;
    for (const occurrence of wasteOccurrences(schedule, today, exceptions, horizon)) {
      if (occurrence.date.slice(0, 7) !== monthKey || occurrence.date < today) continue;
      const pickup = pickupFor(
        schedule.kind,
        schedule,
        occurrence.date,
        today,
        confirmationFor(confirmations, schedule.kind, occurrence.date),
        occurrence.movedFrom,
      );
      const list = byDate.get(occurrence.date) ?? [];
      list.push(pickup);
      byDate.set(occurrence.date, list);
      pickupCount += 1;
    }
  }

  const cells: WasteMonthDay[] = [];
  const leading = weekdayIndex(monthStart);
  for (let index = 0; index < leading; index += 1) {
    cells.push({ date: null, dayOfMonth: null, isToday: false, pickups: [] });
  }
  let cursor = monthStart;
  while (cursor.slice(0, 7) === monthKey) {
    cells.push({
      date: cursor,
      dayOfMonth: Number(cursor.slice(8, 10)),
      isToday: cursor === today,
      pickups: byDate.get(cursor) ?? [],
    });
    cursor = addDays(cursor, 1);
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayOfMonth: null, isToday: false, pickups: [] });
  }

  const weeks: WasteMonthDay[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }

  return {
    monthKey,
    label: formatLongMonth(monthStart),
    weeks,
    pickupCount,
  };
}

export function pickupWhen(date: DayKey, today: DayKey): string {
  const days = diffDays(today, date);
  if (days === 0) return "Heute rausstellen";
  if (days === 1) return "Morgen rausstellen";
  if (days === -1) return "Gestern war der Termin";
  if (days < 0) return `Termin war am ${weekdayShort(date)}`;
  return `in ${days} Tagen · ${weekdayShort(date)}`;
}
