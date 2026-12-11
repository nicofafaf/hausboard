import { describe, expect, it } from "vitest";
import { buildCalendar, type CalendarInput } from "./calendar";
import { addPartyEvent, parsePartyEvents } from "./partyEvents";

/** Kleiner RFC-5545-Leser: entfaltet Zeilen und liest die Ereignisse. */
function parseIcs(text: string) {
  const unfolded = text.replace(/\r\n[ \t]/g, "").split("\r\n");
  const events: { uid: string; summary: string; start: string }[] = [];
  let current: { uid?: string; summary?: string; start?: string } | null = null;
  for (const line of unfolded) {
    if (line === "BEGIN:VEVENT") current = {};
    else if (line === "END:VEVENT" && current) {
      if (current.uid && current.summary && current.start) {
        events.push({ uid: current.uid, summary: current.summary, start: current.start });
      }
      current = null;
    } else if (current && line.startsWith("UID:")) current.uid = line.slice(4);
    else if (current && line.startsWith("SUMMARY:")) current.summary = line.slice(8);
    else if (current && line.startsWith("DTSTART;VALUE=DATE:")) {
      current.start = line.slice("DTSTART;VALUE=DATE:".length);
    }
  }
  return { lines: unfolded, events };
}

const input: CalendarInput = {
  generatedAt: new Date("2026-12-11T12:00:00Z"),
  pickups: [
    { kind: "bio", label: "Bioabfall", date: "2026-12-11" },
    { kind: "gelb", label: "Gelbe Tonne", date: "2026-12-16" },
  ],
  weekPacks: [
    { weekKey: "2026-W50", startsOn: "2026-12-07", label: "Wochenpack Selina" },
    { weekKey: "2026-W51", startsOn: "2026-12-14", label: "Wochenpack Lukas" },
  ],
  weeklyTasks: [
    { id: "w-bad", title: "Bad komplett", weekStart: "2026-12-07" },
    { id: "w-kueche", title: "Große Küchenreinigung", weekStart: "2026-12-07" },
  ],
  parties: [{ id: "p-20261220-1", title: "Familienparty", date: "2026-12-20" }],
};

describe("Kalender-Abo", () => {
  const text = buildCalendar(input);
  const parsed = parseIcs(text);

  it("enthält Müll, Wochenaufgaben, Partys und je Woche ein Wochenpack", () => {
    expect(parsed.events).toHaveLength(7);
    expect(parsed.events.filter((event) => event.summary.includes("rausstellen"))).toHaveLength(2);
    expect(parsed.events.filter((event) => event.summary.startsWith("Wochenpack "))).toHaveLength(2);
    expect(parsed.events.map((event) => event.summary)).toContain("Familienparty");
  });

  it("nutzt Europe/Berlin und ganztägige Einträge", () => {
    expect(text).toContain("X-WR-TIMEZONE:Europe/Berlin");
    expect(text).toContain("BEGIN:VTIMEZONE");
    expect(text).toContain("TZID:Europe/Berlin");
    expect(text).toContain("DTSTART;VALUE=DATE:20261207");
  });

  it("hat keine doppelten UIDs", () => {
    const uids = parsed.events.map((event) => event.uid);
    expect(new Set(uids).size).toBe(uids.length);
  });

  it("maskiert Sonderzeichen", () => {
    const masked = buildCalendar({
      ...input,
      parties: [{ id: "p1", title: "Party, groß; mit Kuchen", date: "2026-12-20" }],
    });
    expect(masked).toContain("SUMMARY:Party\\, groß\\; mit Kuchen");
  });
});

describe("Familienparty-Termine", () => {
  it("liest nur vollständige Zeilen", () => {
    const raw = JSON.stringify([
      { id: "a", title: "Party", date: "2026-12-20" },
      { id: "b", title: "", date: "2026-12-21" },
      { id: "c", title: "Kaputt", date: "20.12.2026" },
    ]);
    expect(parsePartyEvents(raw)).toEqual([{ id: "a", title: "Party", date: "2026-12-20" }]);
    expect(parsePartyEvents("kein json")).toEqual([]);
  });

  it("hängt einen Termin an und entfernt ihn wieder", () => {
    const next = addPartyEvent([], { title: "Familienparty", date: "2026-12-20" });
    expect(next).toHaveLength(1);
    expect(next[0].title).toBe("Familienparty");
    expect(addPartyEvent(next, { title: "Doppelt", date: "2026-12-20" })).toHaveLength(2);
  });
});
