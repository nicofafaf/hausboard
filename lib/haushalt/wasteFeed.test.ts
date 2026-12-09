import { describe, expect, it } from "vitest";
import { pickupFor, type WastePickup, type WasteScheduleView } from "./waste";
import { buildWasteCalendar, escapeIcsText, newFeedToken, tokensMatch } from "./wasteFeed";

const schedule = (overrides: Partial<WasteScheduleView> = {}): WasteScheduleView => ({
  kind: "rest",
  rhythm: "weekly",
  startOn: "2026-12-07",
  note: null,
  ...overrides,
});

const pickup = (
  kind: Parameters<typeof pickupFor>[0],
  date: string,
  overrides: Partial<WasteScheduleView> = {},
): WastePickup => pickupFor(kind, schedule({ kind, ...overrides }), date, "2026-12-06");

describe("Kalender-Abo", () => {
  it("erzeugt einen ganztägigen Termin mit Erinnerung am Vorabend", () => {
    const calendar = buildWasteCalendar([pickup("rest", "2026-12-07")], new Date("2026-12-06T12:00:00Z"));
    expect(calendar.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(calendar).toContain("VERSION:2.0");
    expect(calendar).toContain("DTSTART;VALUE=DATE:20261207");
    expect(calendar).toContain("DTEND;VALUE=DATE:20261208");
    expect(calendar).toContain("SUMMARY:Restmüll rausstellen");
    expect(calendar).toContain("TRIGGER:-PT6H");
    expect(calendar).toContain("UID:waste-rest-20261207@hausboard");
    expect(calendar).toContain("DTSTAMP:20261206T120000Z");
    expect(calendar.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("legt je Termin genau einen Eintrag an", () => {
    const calendar = buildWasteCalendar(
      [pickup("rest", "2026-12-07"), pickup("gelb", "2026-12-08", { rhythm: "every_2_weeks" })],
      new Date("2026-12-06T12:00:00Z"),
    );
    expect(calendar.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(calendar.match(/END:VEVENT/g)).toHaveLength(2);
    expect(calendar).toContain("SUMMARY:Gelbe Tonne rausstellen");
  });

  it("maskiert Sonderzeichen nach RFC 5545", () => {
    expect(escapeIcsText("a,b;c")).toBe("a\\,b\\;c");
    expect(escapeIcsText("Zeile1\nZeile2")).toBe("Zeile1\\nZeile2");
    expect(escapeIcsText("C:\\pfad")).toBe("C:\\\\pfad");
  });

  it("vergleicht Token ohne Teilübereinstimmung", () => {
    const token = newFeedToken();
    expect(token.length).toBeGreaterThan(20);
    expect(tokensMatch(token, token)).toBe(true);
    expect(tokensMatch(token, `${token}x`)).toBe(false);
    expect(tokensMatch(token, token.slice(0, -1))).toBe(false);
    expect(tokensMatch(token, "")).toBe(false);
  });
});
