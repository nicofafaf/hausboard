/**
 * Der Abschluss: der Moment, in dem nichts Pflicht mehr offen ist, und die
 * Wochenkarte am Sonntagabend. Reine Rechnung – die Zahlen kommen aus
 * `wahrheit.ts`, die Uhr von außen.
 *
 * Regeln:
 * - „Heute geschafft“ kommt nur, wenn „muss heute weg“ von mehr als 0 auf 0
 *   fällt. Ein Tag, an dem nie etwas Pflicht war, feiert nicht.
 * - Einmal je Tag: der TagKey entscheidet, nach 23:59 beginnt ein neuer Tag.
 * - Wochenkarte: Sonntag ab 18:00 (Europe/Berlin), am Montag wieder normal.
 */
import { todayKey, weekdayIndex, type DayKey } from "../date";
import type { WahrheitPerson } from "./wahrheit";

/** So lange bleibt „Heute geschafft“ stehen. */
export const CLOSE_MS = 8000;
/** So lange bleibt die Wochenkarte stehen. */
export const WEEK_MS = 8000;
/** So oft kommt die Wochenkarte erneut. */
export const WEEK_EVERY_MS = 5 * 60 * 1000;
/** Ab dieser Stunde am Sonntag. */
export const WEEK_HOUR = 18;

export interface CloseInfo {
  kind: "all" | "rest";
  title: string;
  /** Die ruhige Zeile darunter. */
  line: string;
  /** Wer das Letzte erledigt hat; null, wenn unbekannt. */
  personName: string | null;
  personId: string | null;
  /** „Nico hat das Letzte erledigt.“ oder null. */
  whoLine: string | null;
}

export interface ClosePerson {
  personId: string;
  personName: string;
  title: string;
}

/** Was nach dem Abschluss dasteht – oder null, wenn noch Pflicht offen ist. */
export function closeFor(input: {
  mustCount: number;
  openCount: number;
  lastDone: ClosePerson | null;
}): CloseInfo | null {
  if (input.mustCount > 0) return null;
  const who = input.lastDone?.personName ?? null;
  const whoLine = who ? `${who} hat das Letzte erledigt.` : null;
  if (input.openCount > 0) {
    return {
      kind: "rest",
      title: "Das Nötige ist weg.",
      line: `${input.openCount} freiwillig offen.`,
      personName: who,
      personId: input.lastDone?.personId ?? null,
      whoLine,
    };
  }
  return {
    kind: "all",
    title: "Heute geschafft.",
    line: "Nichts ist liegen geblieben.",
    personName: who,
    personId: input.lastDone?.personId ?? null,
    whoLine,
  };
}

/**
 * Darf der Abschluss jetzt kommen? Nur beim Fall auf 0 und nur einmal je Tag.
 * `shownOn` ist der Tag, an dem er zuletzt lief (null = noch nie).
 */
export function shouldShowClose(input: {
  dayKey: DayKey;
  mustBefore: number;
  mustNow: number;
  shownOn: DayKey | null;
}): boolean {
  if (input.mustBefore <= 0 || input.mustNow > 0) return false;
  return input.shownOn !== input.dayKey;
}

/** Die Stunde in Europe/Berlin, 0 bis 23. */
export function berlinHour(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(at);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "0";
  return Number(hour) % 24;
}

export interface WeekCardPerson {
  personId: string;
  name: string;
  points: number;
}

export interface WeekCard {
  people: WeekCardPerson[];
  /** Wer am meisten hatte; bei Gleichstand mehrere. */
  mostNames: string[];
  /** Wer am wenigsten hatte; bei Gleichstand mehrere. */
  leastNames: string[];
  sentence: string;
}

function joinNames(names: string[]): string {
  if (names.length === 0) return "Niemand";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}

/**
 * Die Wochenkarte: nur Sonntag ab 18:00, sonst null. Am Montag ist alles
 * wieder normal.
 */
export function buildWeekCard(
  people: WahrheitPerson[],
  at: Date,
  dayKey: DayKey = todayKey(at),
): WeekCard | null {
  if (weekdayIndex(dayKey) !== 6) return null;
  if (berlinHour(at) < WEEK_HOUR) return null;
  if (people.length === 0) return null;

  const rows = [...people].sort(
    (left, right) => right.points - left.points || left.name.localeCompare(right.name, "de"),
  );
  const most = rows[0].points;
  const least = rows[rows.length - 1].points;
  const mostNames = rows.filter((person) => person.points === most).map((person) => person.name);
  const leastNames = rows.filter((person) => person.points === least).map((person) => person.name);
  const sentence =
    most <= 0
      ? "Diese Woche hat noch niemand Punkte gesammelt."
      : mostNames.length > 1
        ? `${joinNames(mostNames)} haben diese Woche gleich viel übernommen.`
        : `${joinNames(mostNames)} hat diese Woche am meisten übernommen.`;

  return {
    people: rows.map((person) => ({
      personId: person.personId,
      name: person.name,
      points: person.points,
    })),
    mostNames,
    leastNames,
    sentence,
  };
}
