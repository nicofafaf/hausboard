import { describe, expect, it } from "vitest";
import {
  ANNOUNCEMENTS_PER_EVENING,
  buildAnnouncementCandidates,
  daysWord,
  isAnnouncementWindow,
  minuteToTime,
  nextEveningAnnouncement,
  parseTvAnnouncementSettings,
  selectTvAnnouncements,
  serializeTvAnnouncementSettings,
  timeToMinute,
  TV_ANNOUNCEMENT_DEFAULTS,
  TV_ANNOUNCEMENTS_KEY,
} from "./announcements";
import type { WasteView } from "../haushalt/waste";
import type { CompletionRecord, Snapshot, TaskRecord } from "../types";

const DAY = "2026-12-11"; // Freitag
const NOON = new Date("2026-12-11T12:00:00.000Z").getTime();

const task = (id: string, overrides: Partial<TaskRecord> = {}): TaskRecord => ({
  id,
  areaId: "kueche",
  scope: "SHARED",
  title: `Aufgabe ${id}`,
  details: null,
  points: 10,
  mandatory: true,
  rhythm: { type: "daily" },
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const completion = (overrides: Partial<CompletionRecord> = {}): CompletionRecord => ({
  id: "c1",
  taskId: "alltag",
  personId: "selina",
  completedOn: DAY,
  weekKey: "2026-W50",
  occurrenceKey: DAY,
  points: 10,
  source: "NORMAL",
  status: "PENDING",
  reportedAt: new Date(NOON - 30 * 3_600_000).toISOString(),
  createdAt: new Date(NOON - 30 * 3_600_000).toISOString(),
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true, canConfirm: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true, canConfirm: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true, canConfirm: true },
  ],
  pauses: [],
  areas: [
    {
      id: "kueche",
      name: "Küche",
      floor: "0",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 0,
    },
  ],
  tasks: [task("alltag", { title: "Küche wischen" })],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

const wasteView = (overrides: Partial<WasteView> = {}): WasteView => {
  const pickup = {
    kind: "rest" as const,
    label: "Restmüll",
    short: "Rest",
    tone: "rest",
    date: "2026-12-12",
    daysUntil: 1,
    confirmation: null,
    movedFrom: null,
  };
  return {
    entries: [],
    next: pickup,
    nextDate: pickup.date,
    nextPickups: [pickup],
    upcoming: [pickup],
    configuredCount: 1,
    ...overrides,
  };
};

describe("TV-Ansagen: Einstellungen", () => {
  it("liest Vorgaben und schreibt sie wieder", () => {
    const defaults = parseTvAnnouncementSettings(null);
    expect(defaults).toEqual(TV_ANNOUNCEMENT_DEFAULTS);
    expect(TV_ANNOUNCEMENTS_KEY).toBe("tvAnnouncements");

    const custom = parseTvAnnouncementSettings(
      JSON.stringify({ enabled: false, from: "20:15", to: "21:45", volume: 0.35 }),
    );
    expect(custom).toEqual({ enabled: false, fromMinute: 1215, toMinute: 1305, volume: 0.35 });
    expect(parseTvAnnouncementSettings(serializeTvAnnouncementSettings(custom))).toEqual(custom);
  });

  it("fällt bei kaputtem JSON still auf die Vorgabe zurück", () => {
    expect(parseTvAnnouncementSettings("{kaputt")).toEqual(TV_ANNOUNCEMENT_DEFAULTS);
    expect(timeToMinute("25:00")).toBeNull();
    expect(minuteToTime(1110)).toBe("18:30");
  });

  it("spricht nur im Abendfenster", () => {
    const settings = parseTvAnnouncementSettings(null);
    expect(isAnnouncementWindow(settings, 17 * 60 + 59)).toBe(false);
    expect(isAnnouncementWindow(settings, 18 * 60)).toBe(true);
    expect(isAnnouncementWindow(settings, 21 * 60 + 59)).toBe(true);
    expect(isAnnouncementWindow(settings, 22 * 60)).toBe(false);
    expect(isAnnouncementWindow({ ...settings, enabled: false }, 19 * 60)).toBe(false);
  });
});

describe("TV-Ansagen: drei Anlässe", () => {
  it("nennt eine seit vier Tagen offene Aufgabe mit Name und Frage", () => {
    const candidates = buildAnnouncementCandidates(
      snapshot({
        completions: [
          completion({
            completedOn: "2026-12-07",
            occurrenceKey: "2026-12-07",
            status: "CONFIRMED",
            reportedAt: null,
          }),
        ],
      }),
      null,
      NOON,
    );
    const entry = candidates.find((item) => item.kind === "task");
    expect(entry?.text).toBe("„Küche wischen“ ist seit vier Tagen offen. Lukas, übernimmst du sie?");
    expect(entry?.action).toMatchObject({ type: "task", taskId: "alltag" });
  });

  it("schweigt, wenn die Aufgabe übernommen oder erst zwei Tage offen ist", () => {
    const assigned = buildAnnouncementCandidates(
      snapshot({
        tasks: [task("alltag", { title: "Küche wischen", assigneeId: "selina" })],
        completions: [
          completion({
            completedOn: "2026-12-07",
            occurrenceKey: "2026-12-07",
            status: "CONFIRMED",
            reportedAt: null,
          }),
        ],
      }),
      null,
      NOON,
    );
    expect(assigned.some((item) => item.kind === "task")).toBe(false);

    const young = buildAnnouncementCandidates(
      snapshot({
        completions: [
          completion({
            completedOn: "2026-12-09",
            occurrenceKey: "2026-12-09",
            status: "CONFIRMED",
            reportedAt: null,
          }),
        ],
      }),
      null,
      NOON,
    );
    expect(young.some((item) => item.kind === "task")).toBe(false);
  });

  it("sagt den Müll für morgen an, solange er nicht draußen steht", () => {
    const entry = buildAnnouncementCandidates(snapshot(), wasteView(), NOON).find(
      (item) => item.kind === "waste",
    );
    expect(entry?.text).toBe(
      "Morgen früh kommt die Abfuhr für Restmüll. Steht sie schon draußen?",
    );
    expect(entry?.action).toMatchObject({ type: "waste", kinds: ["rest"], date: "2026-12-12" });
  });

  it("schweigt beim Müll, wenn er schon draußen steht oder erst übermorgen kommt", () => {
    const confirmation = {
      kind: "rest" as const,
      date: "2026-12-12",
      putOutAt: "2026-12-11T18:30:00.000Z",
      putOutByName: "Nico",
      broughtInAt: null,
      broughtInByName: null,
    };
    const out = wasteView({
      next: { ...wasteView().next!, confirmation },
    });
    out.nextPickups = [{ ...out.next!, confirmation }];
    expect(buildAnnouncementCandidates(snapshot(), out, NOON).some((item) => item.kind === "waste")).toBe(false);

    const later = wasteView({ next: { ...wasteView().next!, daysUntil: 2 } });
    expect(buildAnnouncementCandidates(snapshot(), later, NOON).some((item) => item.kind === "waste")).toBe(false);
  });

  it("sagt eine Bestätigung an, die seit 30 Stunden wartet", () => {
    const entry = buildAnnouncementCandidates(
      snapshot({ completions: [completion()] }),
      null,
      NOON,
    ).find((item) => item.kind === "confirm");
    expect(entry?.text).toBe(
      "Selina wartet seit 30 Stunden auf deine Bestätigung für „Küche wischen“.",
    );
    expect(entry?.action).toMatchObject({ type: "confirm", completionId: "c1" });
  });

  it("schweigt bei einer frisch gemeldeten Bestätigung", () => {
    const fresh = completion({
      reportedAt: new Date(NOON - 2 * 3_600_000).toISOString(),
    });
    expect(
      buildAnnouncementCandidates(snapshot({ completions: [fresh] }), null, NOON).some(
        (item) => item.kind === "confirm",
      ),
    ).toBe(false);
  });
});

describe("TV-Ansagen: Fenster und Abendruhe", () => {
  const candidates = buildAnnouncementCandidates(
    snapshot({
      completions: [
        completion({
          completedOn: "2026-12-07",
          status: "CONFIRMED",
          reportedAt: null,
          occurrenceKey: "2026-12-07",
        }),
      ],
    }),
    wasteView(),
    NOON,
  );

  it("schweigt während einer Partie oder außerhalb der Zeit", () => {
    const settings = parseTvAnnouncementSettings(null);
    expect(selectTvAnnouncements(candidates, settings, 19 * 60, true)).toEqual([]);
    expect(selectTvAnnouncements(candidates, settings, 23 * 60, false)).toEqual([]);
    expect(selectTvAnnouncements(candidates, settings, 19 * 60, false).length).toBeGreaterThan(0);
  });

  it("lässt höchstens zwei Meldungen pro Abend zu", () => {
    const settings = parseTvAnnouncementSettings(null);
    const selected = selectTvAnnouncements(candidates, settings, 19 * 60, false);
    expect(selected.length).toBeLessThanOrEqual(ANNOUNCEMENTS_PER_EVENING);

    expect(nextEveningAnnouncement(selected, [], false)?.id).toBe(selected[0].id);
    expect(nextEveningAnnouncement(selected, [selected[0].id], false)?.id).toBe(selected[1].id);
    expect(nextEveningAnnouncement(selected, selected.map((item) => item.id), false)).toBeNull();
  });

  it("„Später“ schweigt für den ganzen Abend", () => {
    expect(nextEveningAnnouncement(candidates, [], true)).toBeNull();
  });

  it("schreibt Zahlen bis zehn als Wort", () => {
    expect(daysWord(3)).toBe("drei");
    expect(daysWord(4)).toBe("vier");
    expect(daysWord(11)).toBe("11");
  });
});
