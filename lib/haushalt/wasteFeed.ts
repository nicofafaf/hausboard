/**
 * Kalender-Abo für den Müllplan. Reine Text-Erzeugung nach RFC 5545, damit
 * die Termine auch ohne HausBoard im Handy-Kalender stehen – inklusive
 * Erinnerung am Vorabend. Keine Aufgaben, keine privaten Bereiche.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { addDays, type DayKey } from "../date";
import type { WastePickup } from "./waste";

export const WASTE_FEED_TOKEN_KEY = "waste_feed_token";

/** 32 zufällige Bytes, url-safe – als Pfadbestandteil gut lesbar. */
export function newFeedToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Vergleicht zwei Token ohne frühen Abbruch (kein Zeitkanal). */
export function tokensMatch(expected: string, given: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(given, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function icsDate(key: DayKey): string {
  return key.replaceAll("-", "");
}

function icsStamp(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
}

/** Textwerte nach RFC 5545 maskieren. */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n");
}

function eventFor(pickup: WastePickup, generatedAt: Date): string[] {
  const summary = `${pickup.label} rausstellen`;
  return [
    "BEGIN:VEVENT",
    `UID:waste-${pickup.kind}-${icsDate(pickup.date)}@hausboard`,
    `DTSTAMP:${icsStamp(generatedAt)}`,
    `DTSTART;VALUE=DATE:${icsDate(pickup.date)}`,
    `DTEND;VALUE=DATE:${icsDate(addDays(pickup.date, 1))}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    "DESCRIPTION:HausBoard · Müllplan",
    "TRANSP:TRANSPARENT",
    "CATEGORIES:Müll",
    // 18:00 am Vorabend: ganztägiger Termin beginnt um 00:00.
    "BEGIN:VALARM",
    "TRIGGER:-PT6H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(summary)}`,
    "END:VALARM",
    "END:VEVENT",
  ];
}

/** Ganze Kalenderdatei für die übergebenen Termine. */
export function buildWasteCalendar(pickups: WastePickup[], generatedAt: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HausBoard//Muellplan//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:HausBoard Müll",
    "X-WR-CALDESC:Abholtage aus dem HausBoard-Müllplan",
    "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
    "X-PUBLISHED-TTL:PT12H",
    ...pickups.flatMap((pickup) => eventFor(pickup, generatedAt)),
    "END:VCALENDAR",
  ];
  return `${lines.join("\r\n")}\r\n`;
}
