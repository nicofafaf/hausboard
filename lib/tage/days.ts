/**
 * Geburtstage und Jahrestage (Paket 32). Reine Regeln: nächster Termin,
 * Tage bis dahin, Text für TV und Push, Sichtbarkeit der Geschenkidee.
 *
 * Das Jahr ist optional. Ohne Jahr gibt es kein „wird 24“ – nur den Tag.
 */
import { diffDays, keyToUtc, monthOf, type DayKey } from "../date";

export type SpecialDayKind = "BIRTHDAY" | "ANNIVERSARY" | "WEDDING" | "OWN" | "HOUSE";

export interface SpecialDayRecord {
  id: string;
  personId: string | null;
  personName: string | null;
  kind: SpecialDayKind;
  title: string | null;
  day: number;
  month: number;
  year: number | null;
  gift: string | null;
  createdByPersonId: string | null;
}

export const SPECIAL_DAY_KINDS: { value: SpecialDayKind; label: string }[] = [
  { value: "BIRTHDAY", label: "Geburtstag" },
  { value: "ANNIVERSARY", label: "Jahrestag" },
  { value: "WEDDING", label: "Hochzeitstag" },
  { value: "OWN", label: "Eigener Tag" },
  { value: "HOUSE", label: "Haus-Tag" },
];

export const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
] as const;

export function isSpecialDayKind(value: unknown): value is SpecialDayKind {
  return typeof value === "string" && SPECIAL_DAY_KINDS.some((entry) => entry.value === value);
}

export function kindLabel(kind: SpecialDayKind): string {
  return SPECIAL_DAY_KINDS.find((entry) => entry.value === kind)?.label ?? "Tag";
}

/** „12. März“ – ohne Jahr, weil der Tag jedes Jahr wiederkehrt. */
export function dateLabel(record: Pick<SpecialDayRecord, "day" | "month">): string {
  return `${record.day}. ${MONTHS[record.month - 1] ?? ""}`;
}

/** 29. Februar fällt in Nicht-Schaltjahren auf den 28. Februar. */
export function occurrenceInYear(month: number, day: number, year: number): DayKey {
  const safeMonth = Math.min(12, Math.max(1, month));
  const maxDay = new Date(Date.UTC(year, safeMonth, 0)).getUTCDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${year}-${pad(safeMonth)}-${pad(safeDay)}`;
}

/** Nächster Termin am oder nach `today`; ohne Jahr gilt der Tag jedes Jahr. */
export function nextOccurrence(
  record: Pick<SpecialDayRecord, "month" | "day">,
  today: DayKey,
): DayKey {
  const year = keyToUtc(today).getUTCFullYear();
  const thisYear = occurrenceInYear(record.month, record.day, year);
  if (thisYear >= today) return thisYear;
  return occurrenceInYear(record.month, record.day, year + 1);
}

export interface UpcomingDay {
  record: SpecialDayRecord;
  date: DayKey;
  days: number;
  /** „heute“, „morgen“, „in 3 Tagen“ */
  when: string;
  /** „wird 24“ oder „24 Jahre“ – nur mit Jahr. */
  age: string | null;
}

export function daysLabel(days: number): string {
  if (days <= 0) return "heute";
  if (days === 1) return "morgen";
  return `in ${days} Tagen`;
}

/** „wird 24“ nur beim Geburtstag mit Jahr, sonst „24 Jahre“. */
export function ageLabel(record: SpecialDayRecord, occurrenceYear: number): string | null {
  if (record.year === null) return null;
  const years = occurrenceYear - record.year;
  if (years < 0) return null;
  if (record.kind === "BIRTHDAY") return `wird ${years}`;
  if (record.kind === "OWN" || record.kind === "HOUSE") return `${years}. Mal`;
  return `${years} Jahre`;
}

export function upcomingSpecialDays(
  records: SpecialDayRecord[],
  today: DayKey,
  limit = 5,
): UpcomingDay[] {
  return records
    .map((record) => {
      const date = nextOccurrence(record, today);
      const days = diffDays(today, date);
      return {
        record,
        date,
        days,
        when: daysLabel(days),
        age: ageLabel(record, keyToUtc(date).getUTCFullYear()),
      };
    })
    .sort(
      (a, b) =>
        a.days - b.days ||
        (a.record.personName ?? a.record.title ?? "").localeCompare(
          b.record.personName ?? b.record.title ?? "",
          "de",
        ),
    )
    .slice(0, Math.max(0, limit));
}

/** Nur die Termine, die heute stattfinden. */
export function specialDaysOn(records: SpecialDayRecord[], today: DayKey): SpecialDayRecord[] {
  const year = keyToUtc(today).getUTCFullYear();
  return records.filter(
    (record) => occurrenceInYear(record.month, record.day, year) === today,
  );
}

/** „Selina hat Geburtstag“ – ohne Punkt, für Streifen und Sätze. */
export function headline(record: SpecialDayRecord): string {
  const name = record.personName;
  if (record.kind === "HOUSE" || !name) return record.title?.trim() || "Haus-Tag";
  if (record.kind === "BIRTHDAY") return `${name} hat Geburtstag`;
  if (record.kind === "ANNIVERSARY") return `${name} hat Jahrestag`;
  if (record.kind === "WEDDING") return `${name} hat Hochzeitstag`;
  return `${name}: ${record.title?.trim() || "eigener Tag"}`;
}

/** „Heute: Selina hat Geburtstag.“ */
export function daySentence(record: SpecialDayRecord): string {
  return `Heute: ${headline(record)}.`;
}

/**
 * Streifen im TV-Kopf: alle Termine der nächsten sieben Tage.
 * Genau sieben Tage vorher ist der Geburtstag damit sichtbar.
 */
export function weekAheadLines(records: SpecialDayRecord[], today: DayKey): string[] {
  return records
    .map((record) => ({
      record,
      days: diffDays(today, nextOccurrence(record, today)),
    }))
    .filter((entry) => entry.days >= 1 && entry.days <= 7)
    .sort((a, b) => a.days - b.days)
    .slice(0, 2)
    .map((entry) => `In ${entry.days} Tagen: ${headline(entry.record)}`);
}

/** Eine Meldung pro Tag: alle heutigen Termine in einem Satz. */
export function todayGreeting(records: SpecialDayRecord[], today: DayKey): string | null {
  const todayRecords = specialDaysOn(records, today);
  if (todayRecords.length === 0) return null;
  return todayRecords.map(daySentence).join(" ");
}

/** Geschenkidee: nur die eintragende Person und Admins. */
export function canSeeGift(
  record: Pick<SpecialDayRecord, "createdByPersonId">,
  viewer: { personId: string; role: string },
): boolean {
  if (viewer.role === "ADMIN") return true;
  return record.createdByPersonId === viewer.personId;
}

/** Kopie für die Anzeige: fremde Geschenkideen werden serverseitig entfernt. */
export function withVisibleGift(
  record: SpecialDayRecord,
  viewer: { personId: string; role: string },
): SpecialDayRecord {
  return canSeeGift(record, viewer) ? record : { ...record, gift: null };
}

/** Monat des Tages-Keys (für Formulare). */
export function monthOfDay(dayKey: DayKey): number {
  return monthOf(dayKey);
}
