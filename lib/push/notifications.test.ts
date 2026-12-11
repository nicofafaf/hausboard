import { describe, expect, it } from "vitest";
import { buildPushDrafts } from "./notifications";
import {
  DEFAULT_PUSH_PREFS,
  enabledKinds,
  formatMinute,
  isDueAt,
  normalizeMinute,
  parseTime,
} from "./prefs";
import { parsePushSubscription } from "./subscription";
import { buildReminderStrip } from "./strip";
import { weekPackFor } from "../haushalt/weekPack";
import type { PersonRecord } from "../types";

const ALL = ["tasks", "waste", "weekpack", "mealpack", "shopping", "confirm", "review"] as const;

describe("Erinnerungs-Einstellungen", () => {
  it("steht ohne Eintrag auf 19:00 und alle Anlässe an", () => {
    expect(formatMinute(DEFAULT_PUSH_PREFS.minute)).toBe("19:00");
    expect(enabledKinds(DEFAULT_PUSH_PREFS)).toEqual([
      "tasks",
      "waste",
      "weekpack",
      "mealpack",
      "shopping",
      "confirm",
      "review",
    ]);
  });

  it("lässt Essenspack und Einkauf einzeln abschalten", () => {
    const kinds = enabledKinds({
      ...DEFAULT_PUSH_PREFS,
      mealPack: false,
      shoppingDone: false,
    });
    expect(kinds).not.toContain("mealpack");
    expect(kinds).not.toContain("shopping");
  });

  it("nimmt eine gültige Uhrzeit und fällt sonst ruhig auf 19:00 zurück", () => {
    expect(parseTime("07:05")).toBe(425);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("19:60")).toBeNull();
    expect(normalizeMinute(Number.NaN)).toBe(1140);
    expect(normalizeMinute(2000)).toBe(1140);
  });

  it("ist zehn Minuten lang fällig, damit kein Takt etwas verpasst", () => {
    expect(isDueAt(1140, 1139)).toBe(false);
    expect(isDueAt(1140, 1140)).toBe(true);
    expect(isDueAt(1140, 1149)).toBe(true);
    expect(isDueAt(1140, 1150)).toBe(false);
  });
});

describe("Push-Texte", () => {
  it("sagt kurz, was ansteht, mit Zielseite", () => {
    const drafts = buildPushDrafts(
      {
        dayKey: "2026-12-11",
        pendingFrom: "Selina",
        wasteTomorrow: ["Gelbe Tonne"],
        openTaskCount: 3,
        weekPackMine: true,
        reviewReady: true,
      },
      [...ALL],
    );
    expect(drafts.map((draft) => [draft.body, draft.url])).toEqual([
      ["Selina wartet auf deine Bestätigung", "/bestaetigen"],
      ["Morgen Gelbe Tonne", "/muell"],
      ["3 Aufgaben offen", "/meine"],
      ["Dein Wochenpack ist da", "/woche"],
      ["Wochenrückblick ist da", "/rueckblick"],
    ]);
    expect(drafts.every((draft) => draft.title === "HausBoard")).toBe(true);
  });

  it("lässt leere Anlässe weg und schreibt Einzahl richtig", () => {
    const drafts = buildPushDrafts(
      { dayKey: "2026-12-11", openTaskCount: 1, wasteTomorrow: [], pendingFrom: null },
      ["tasks", "waste", "confirm"],
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0].body).toBe("1 Aufgabe offen");
  });

  it("verschickt nur eingeschaltete Anlässe", () => {
    const drafts = buildPushDrafts(
      { dayKey: "2026-12-11", openTaskCount: 4, pendingFrom: "Nico", wasteTomorrow: ["Rest"] },
      ["confirm"],
    );
    expect(drafts.map((draft) => draft.kind)).toEqual(["confirm"]);
  });

  it("schickt den Tag selbst an alle mit Erinnerungen, unabhängig von den Abend-Anlässen", () => {
    const drafts = buildPushDrafts(
      { dayKey: "2026-12-11", daysToday: "Heute: Selina hat Geburtstag." },
      [],
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({
      kind: "days",
      body: "Heute: Selina hat Geburtstag.",
      url: "/tage",
    });
  });

  it("schickt Montag früh Essenspack und Einkaufsliste", () => {
    const drafts = buildPushDrafts(
      { dayKey: "2026-12-07", mealPackReady: true, shoppingReady: true },
      ["mealpack", "shopping"],
    );
    expect(drafts.map((draft) => [draft.body, draft.url])).toEqual([
      ["Neues Wochenpack ist da", "/woche/pack"],
      ["Einkaufsliste fertig", "/einkauf"],
    ]);
  });

  it("schickt den Rückblick nur, wenn er bereit ist", () => {
    expect(
      buildPushDrafts({ dayKey: "2026-12-13", reviewReady: true }, ["review"]).map(
        (draft) => draft.body,
      ),
    ).toEqual(["Wochenrückblick ist da"]);
    expect(buildPushDrafts({ dayKey: "2026-12-12", reviewReady: false }, ["review"])).toEqual(
      [],
    );
  });

  it("baut den Streifen aus derselben Reihenfolge", () => {
    expect(
      buildReminderStrip({ dayKey: "2026-12-11", pendingFrom: "Selina", openTaskCount: 3 }),
    ).toEqual({ text: "Selina wartet auf deine Bestätigung", href: "/bestaetigen" });
    expect(buildReminderStrip({ dayKey: "2026-12-11", wasteTomorrow: ["Rest"] })).toEqual({
      text: "Morgen Rest",
      href: "/muell",
    });
    // Die Zahl offener Aufgaben steht bereits im Kopf – kein zweiter Streifen.
    expect(buildReminderStrip({ dayKey: "2026-12-11", openTaskCount: 3 })).toBeNull();
    expect(buildReminderStrip({ dayKey: "2026-12-11" })).toBeNull();
  });

  it("akzeptiert nur vollständige HTTPS-Abos", () => {
    expect(
      parsePushSubscription({
        endpoint: "https://push.example.invalid/abc",
        keys: { p256dh: "x".repeat(30), auth: "y".repeat(12) },
      }),
    ).not.toBeNull();
    expect(
      parsePushSubscription({
        endpoint: "http://push.example.invalid/abc",
        keys: { p256dh: "x".repeat(30), auth: "y".repeat(12) },
      }),
    ).toBeNull();
    expect(parsePushSubscription({ endpoint: "https://push.example.invalid/abc" })).toBeNull();
  });
});

describe("Wochenpack", () => {
  const people: PersonRecord[] = [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
  ];

  it("trägt den Namen der Rotationsperson", () => {
    const pack = weekPackFor("2026-12-07", people, []);
    expect(pack.weekKey).toBe("2026-W50");
    expect(pack.startsOn).toBe("2026-12-07");
    expect(pack.personName).toBe("Selina");
    expect(pack.label).toBe("Wochenpack Selina");
  });

  it("bleibt ohne Personen ruhig", () => {
    expect(weekPackFor("2026-12-07", [], []).label).toBe("Wochenpack");
  });
});
