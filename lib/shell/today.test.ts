import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { TaskView } from "../haushalt/board";
import { formatDayContext, runningGameForToday, todayStage } from "./today";

function task(over: Partial<TaskView> & { id: string; title: string }): TaskView {
  return {
    details: null,
    scope: "SHARED",
    points: 0,
    areaId: "area",
    areaName: "Küche",
    floor: "EG",
    floorLabel: "Erdgeschoss",
    rhythm: { type: "weekly" },
    rhythmLabel: "Wöchentlich",
    due: true,
    overdue: false,
    daysSince: 8,
    statusReason: "diese Woche offen",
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
    ...over,
  };
}

const dayKey = "2026-12-10";
const base = {
  dayKey,
  at: new Date("2026-12-10T19:30:00Z"),
  people: [{ name: "Nico", paused: false }],
  rotationName: "Selina" as string | null,
  waste: { configured: true, next: { labels: ["Restmüll"], date: "2026-12-11", daysUntil: 1 } },
  shopping: [{ name: "Milch", quantity: "2 l" }],
  running: null,
  gameCount: 5,
  week: { rangeLabel: "07.12.2026 – 13.12.2026", openCount: 6 },
};

describe("Heute-Bühne", () => {
  it("nennt Tag und Tageszeit statt eines Zählers", () => {
    expect(formatDayContext(dayKey, base.at)).toBe("Donnerstag, 10. Dezember · Abend");
  });

  it("stellt die überfällige Aufgabe nach vorn und verlinkt sie", () => {
    const cards = todayStage({
      ...base,
      tasks: [
        task({ id: "frisch", title: "Bad putzen", points: 1 }),
        task({ id: "alt", title: "Kühlschrank auswischen", points: 2, overdue: true }),
      ],
    });
    expect(cards[0].title).toBe("Kühlschrank auswischen");
    expect(cards[0].status).toBe("Überfällig");
    expect(cards[0].shortStatus).toBe("Fällig");
    expect(cards[0].href).toBe("/heute#aufgabe-alt");
    expect(cards).toHaveLength(5);
  });

  it("nimmt Müll nach vorn, wenn heute oder morgen ein Termin ist", () => {
    const cards = todayStage({
      ...base,
      waste: { configured: true, next: { labels: ["Restmüll", "Bio"], date: dayKey, daysUntil: 0 } },
      tasks: [],
    });
    expect(cards[0].id).toBe("waste");
    expect(cards[0].title).toBe("Restmüll & Bio");
    expect(cards[0].status).toBe("Heute");
    expect(cards[0].cta).toBe("Müll bestätigen");
    // Der Müll steht nur einmal auf der Bühne.
    expect(cards.filter((card) => card.id === "waste")).toHaveLength(1);
  });

  it("erfindet an einem leeren Tag keine Zahlen", () => {
    const cards = todayStage({
      ...base,
      tasks: [],
      waste: { configured: false, next: null },
      shopping: [],
      people: [],
      rotationName: null,
    });
    expect(cards[0].title).toBe("Heute ist nichts offen");
    expect(cards[0].meta).toBe("0 offen");
    const waste = cards.find((card) => card.id === "waste");
    expect(waste?.title).toBe("Müll einrichten");
    expect(waste?.href).toBe("/muell#muell-einstellen");
    const shopping = cards.find((card) => card.id === "shopping");
    expect(shopping?.meta).toBe("nichts offen");
    expect(shopping?.cta).toBe("Etwas ergänzen");
  });

  it("zeigt eine laufende Familienrunde mit Weg zurück in den Raum", () => {
    const cards = todayStage({
      ...base,
      tasks: [],
      running: { code: "4711", game: "familieparty", title: "FamilieParty", round: 3 },
    });
    const games = cards.find((card) => card.id === "games");
    expect(games?.status).toBe("Läuft · Runde 3");
    expect(games?.cta).toBe("Weiter spielen");
    expect(games?.href).toBe("/spiele/familieparty/4711");
  });

  it("gibt jeder Karte ein Bild, das im Repo liegt", () => {
    const cards = todayStage({ ...base, tasks: [] });
    expect(new Set(cards.map((card) => card.id)).size).toBe(5);
    for (const card of cards) {
      expect(card.image.alt.length, card.id).toBeGreaterThan(10);
      expect(existsSync(join(process.cwd(), "public", card.image.src)), card.image.src).toBe(true);
    }
  });

  it("wählt die erste laufende Partie", () => {
    expect(runningGameForToday([])).toBeNull();
    const running = runningGameForToday([{ code: "4711", game: "quiz", round: 2 }]);
    expect(running?.title).toBe("Haushalts-Quiz");
    expect(running?.round).toBe(2);
  });
});
