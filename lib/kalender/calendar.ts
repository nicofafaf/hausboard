/**
 * Ein Kalender für alles: Müll, Wochenaufgaben, Familienparty und je Woche
 * ein Ganztags-Eintrag mit dem Wochenpack. Reine Text-Erzeugung nach RFC 5545,
 * Zeitzone Europe/Berlin. Keine privaten Aufgaben, keine Personen-Details.
 */
import { addDays, type DayKey } from "../date";
import { escapeIcsText } from "../haushalt/wasteFeed";

export interface CalendarWaste {
  kind: string;
  label: string;
  date: DayKey;
}

export interface CalendarWeeklyTask {
  id: string;
  title: string;
  weekStart: DayKey;
}

export interface CalendarParty {
  id: string;
  title: string;
  date: DayKey;
}

export interface CalendarWeekPack {
  weekKey: string;
  startsOn: DayKey;
  label: string;
}

export interface CalendarInput {
  pickups: CalendarWaste[];
  weeklyTasks: CalendarWeeklyTask[];
  parties: CalendarParty[];
  weekPacks: CalendarWeekPack[];
  generatedAt: Date;
}

function icsDate(key: DayKey): string {
  return key.replaceAll("-", "");
}

function stamp(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
}

function event(input: {
  uid: string;
  date: DayKey;
  summary: string;
  category: string;
  description?: string;
  alarm?: boolean;
  generatedAt: Date;
}): string[] {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${input.uid}@hausboard`,
    `DTSTAMP:${stamp(input.generatedAt)}`,
    `DTSTART;VALUE=DATE:${icsDate(input.date)}`,
    `DTEND;VALUE=DATE:${icsDate(addDays(input.date, 1))}`,
    `SUMMARY:${escapeIcsText(input.summary)}`,
    "TRANSP:TRANSPARENT",
    `CATEGORIES:${escapeIcsText(input.category)}`,
  ];
  if (input.description) lines.push(`DESCRIPTION:${escapeIcsText(input.description)}`);
  if (input.alarm) {
    lines.push(
      "BEGIN:VALARM",
      "TRIGGER:-PT6H",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(input.summary)}`,
      "END:VALARM",
    );
  }
  lines.push("END:VEVENT");
  return lines;
}

const TIME_ZONE_BLOCK = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Berlin",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

export function buildCalendar(input: CalendarInput): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HausBoard//Kalender//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:HausBoard",
    "X-WR-TIMEZONE:Europe/Berlin",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
    ...TIME_ZONE_BLOCK,
  ];

  for (const pickup of input.pickups) {
    lines.push(
      ...event({
        uid: `waste-${pickup.kind}-${icsDate(pickup.date)}`,
        date: pickup.date,
        summary: `${pickup.label} rausstellen`,
        category: "Müll",
        description: "HausBoard · Müllplan",
        alarm: true,
        generatedAt: input.generatedAt,
      }),
    );
  }

  for (const weekPack of input.weekPacks) {
    lines.push(
      ...event({
        uid: `weekpack-${weekPack.weekKey}`,
        date: weekPack.startsOn,
        summary: weekPack.label,
        category: "Wochenpack",
        description: "HausBoard · Wochenaufgaben",
        generatedAt: input.generatedAt,
      }),
    );
  }

  for (const task of input.weeklyTasks) {
    lines.push(
      ...event({
        uid: `weekly-${task.id}-${icsDate(task.weekStart)}`,
        date: task.weekStart,
        summary: task.title,
        category: "Wochenaufgabe",
        description: "HausBoard · Wochenaufgabe",
        generatedAt: input.generatedAt,
      }),
    );
  }

  for (const party of input.parties) {
    lines.push(
      ...event({
        uid: `party-${party.id}`,
        date: party.date,
        summary: party.title,
        category: "Familienparty",
        description: "HausBoard · Familienparty",
        generatedAt: input.generatedAt,
      }),
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
