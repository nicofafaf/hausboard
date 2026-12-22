import { describe, expect, it } from "vitest";
import {
  dayShort,
  startFigures,
  startHero,
  startOpenLabel,
  startStrips,
  startTiles,
  weekdayName,
  type StartInput,
} from "./start";
import type { TaskView } from "../haushalt/board";
import type { CompletionRecord, PersonRecord } from "../types";

function input(overrides: Partial<StartInput> = {}): StartInput {
  return {
    dayKey: "2026-12-12",
    tasks: [],
    tasksOpen: 0,
    waste: { label: null, daysUntil: null },
    pendingCount: 0,
    shoppingOpen: 0,
    mealOpen: 7,
    meals: [],
    running: null,
    gameCount: 5,
    evening: { started: false, points: 0 },
    ...overrides,
  };
}

describe("Startbild-Logik", () => {
  it("nennt den Wochentag ohne Datum", () => {
    expect(weekdayName("2026-12-12")).toBe("Samstag");
    expect(weekdayName("2026-12-14")).toBe("Montag");
  });

  it("kürzt die Wochentage ab Montag", () => {
    expect(dayShort(0)).toBe("Mo");
    expect(dayShort(6)).toBe("So");
    expect(dayShort(7)).toBe("Mo");
  });

  it("nimmt den Termin heute vor einer überfälligen Aufgabe", () => {
    const hero = startHero(
      input({
        tasks: [{ id: "a", title: "Bad putzen", areaName: "Bad", overdue: true }],
        waste: { label: "Gelber Sack", daysUntil: 0 },
      }),
    );
    expect(hero.title).toBe("Müll raus");
    expect(hero.href).toBe("/muell");
  });

  it("nimmt eine überfällige Aufgabe, wenn kein Termin ansteht", () => {
    const hero = startHero(
      input({
        tasks: [{ id: "a", title: "Bad putzen", areaName: "Bad", overdue: true }],
        waste: { label: "Gelber Sack", daysUntil: 4 },
      }),
    );
    expect(hero.title).toBe("Bad putzen");
    expect(hero.href).toBe("/meine#aufgabe-a");
  });

  it("sagt „Müll raus“, wenn der Termin heute oder morgen ist", () => {
    const hero = startHero(input({ waste: { label: "Gelber Sack", daysUntil: 0 } }));
    expect(hero.title).toBe("Müll raus");
    expect(hero.hint).toContain("Gelber Sack");
    expect(hero.href).toBe("/muell");
  });

  it("bleibt nie leer", () => {
    const hero = startHero(input());
    expect(hero.title.length).toBeGreaterThan(0);
    expect(hero.hint.length).toBeGreaterThan(0);
  });

  it("gibt genau einer Kachel Licht", () => {
    const tiles = startTiles(input({ waste: { label: "Papier", daysUntil: 1 } }));
    expect(tiles).toHaveLength(4);
    expect(tiles.filter((tile) => tile.active)).toHaveLength(1);
    expect(tiles.find((tile) => tile.active)?.id).toBe("haushalt");
    expect(tiles.map((tile) => tile.id)).toEqual(["haushalt", "essen", "spiele", "einkauf"]);
  });

  it("zeigt vor 19:00 keine Abend-Kachel", () => {
    const tiles = startTiles(input({ evening: { started: false, points: 12 } }));
    expect(tiles).toHaveLength(4);
    expect(tiles.some((tile) => tile.id === "abend")).toBe(false);
  });

  it("hängt ab 19:00 die Abend-Kachel mit den offenen Punkten an", () => {
    const tiles = startTiles(input({ evening: { started: true, points: 12 } }));
    expect(tiles).toHaveLength(5);
    const abend = tiles.find((tile) => tile.id === "abend");
    expect(abend).toMatchObject({ href: "/abend", value: 12, active: false });
    expect(tiles.filter((tile) => tile.active)).toHaveLength(1);
  });

  it("setzt das Licht auf Einkauf, wenn der Einkauf der Hauptpunkt ist", () => {
    const tiles = startTiles(input({ shoppingOpen: 4 }));
    expect(tiles.find((tile) => tile.active)?.id).toBe("einkauf");
    expect(tiles.find((tile) => tile.id === "einkauf")?.value).toBe(4);
  });

  it("liefert drei Streifen mit mindestens einer Karte", () => {
    const strips = startStrips(input());
    expect(strips.map((strip) => strip.id)).toEqual(["heute", "essen", "spiele"]);
    for (const strip of strips) {
      expect(strip.cards.length).toBeGreaterThan(0);
      for (const card of strip.cards) {
        expect(card.title.length).toBeGreaterThan(0);
        expect(card.href.startsWith("/")).toBe(true);
      }
    }
  });

  it("zeigt die Gerichte der Woche mit Wochentag", () => {
    const strips = startStrips(
      input({ meals: [{ name: "Lasagne", dayIndex: 0 }, { name: "Suppe", dayIndex: 2 }] }),
    );
    const essen = strips.find((strip) => strip.id === "essen");
    expect(essen?.cards[0].title).toBe("Lasagne");
    expect(essen?.cards[0].meta).toContain("Mo");
  });

  it("rechnet offene Zahl, offene Punkte und Wochenpunkte aus derselben Wahrheit", () => {
    const people: PersonRecord[] = [
      {
        id: "nico",
        name: "Nico",
        role: "ADMIN",
        rotationOrder: 0,
        active: true,
        canConfirm: true,
        earnsPoints: true,
        getsReminders: true,
        expiresAt: null,
      },
    ];
    const task = (overrides: Partial<TaskView>): TaskView => ({
      id: "t",
      title: "Aufgabe",
      details: null,
      scope: "SHARED",
      points: 5,
      areaId: "kueche",
      areaName: "Küche",
      floor: "1",
      floorLabel: "Erste Etage",
      rhythm: { type: "weekly" },
      rhythmLabel: "Wöchentlich",
      due: true,
      overdue: false,
      daysSince: null,
      statusReason: "",
      occurrenceKey: "2026-W50",
      weekKey: "2026-W50",
      weekNumber: 50,
      voluntary: false,
      statusLabel: "offen",
      completedInPeriod: false,
      completedOccurrenceKey: null,
      lastCompletedOn: null,
      lastCompletedByName: null,
      assigneeId: null,
      assigneeName: null,
      ownerIds: [],
      dueOn: null,
      onUseRequestId: null,
      isOnUse: false,
      status: "open",
      pendingConfirmationId: null,
      pendingById: null,
      pendingByName: null,
      pendingSince: null,
      rejectReason: null,
      released: false,
      ...overrides,
    });
    const completion: CompletionRecord = {
      id: "c1",
      taskId: "done",
      personId: "nico",
      completedOn: "2026-12-12",
      weekKey: "2026-W50",
      occurrenceKey: "2026-W50",
      points: 3,
      source: "NORMAL",
      guestName: null,
      status: "CONFIRMED",
      reportedAt: null,
      confirmedAt: null,
      confirmedByPersonId: null,
      rejectReason: null,
      createdAt: "2026-12-12T10:00:00.000Z",
    };
    const figures = startFigures({
      people,
      completions: [completion],
      tasks: [task({ id: "open", points: 5 }), task({ id: "second", points: 3 })],
      dayKey: "2026-12-12",
    });
    expect(figures).toEqual({ openCount: 2, openPoints: 8, weekPoints: 3 });
    expect(startOpenLabel(figures)).toBe("2 offen · 8 Punkte offen");
    expect(startOpenLabel({ openCount: 0, openPoints: 0, weekPoints: 0 })).toBe("nichts offen");
  });
});
