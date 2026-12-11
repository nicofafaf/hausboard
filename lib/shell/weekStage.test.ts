import { describe, expect, it } from "vitest";
import type { TaskView } from "../haushalt/board";
import { weekStageCards } from "./weekStage";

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
    daysSince: 9,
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

const PEOPLE = [
  { id: "p1", name: "Nico", avatarSeed: "seed-nico" },
  { id: "p2", name: "Selina", avatarSeed: "seed-selina" },
];

const WEEK = { rangeLabel: "07.12.2026 – 13.12.2026", openCount: 3, doneCount: 2 };

describe("Wochen-Bühne", () => {
  it("stellt den größten offenen Punkt in die Mitte, mit Person", () => {
    const cards = weekStageCards({
      openTasks: [
        task({ id: "a", title: "Staubsaugen", points: 1, assigneeId: "p1", assigneeName: "Nico" }),
        task({
          id: "b",
          title: "Bad putzen",
          points: 3,
          overdue: true,
          assigneeId: "p2",
          assigneeName: "Selina",
        }),
      ],
      people: PEOPLE,
      week: WEEK,
    });
    expect(cards[0].title).toBe("Bad putzen");
    expect(cards[0].person).toEqual({ name: "Selina", seed: "seed-selina" });
    expect(cards[0].tagline).toBe("Selina · Küche");
    expect(cards[0].status).toBe("Überfällig");
    expect(cards[0].cta).toBe("Erledigt");
    expect(cards[0].href).toBe("/woche#aufgabe-b");
  });

  it("zeigt die anderen offenen Punkte mit Person daneben", () => {
    const cards = weekStageCards({
      openTasks: [
        task({ id: "a", title: "Staubsaugen", points: 1, assigneeId: "p1", assigneeName: "Nico" }),
        task({ id: "b", title: "Bad putzen", points: 3, assigneeId: "p2", assigneeName: "Selina" }),
        task({ id: "c", title: "Fenster", points: 2, assigneeId: "p1", assigneeName: "Nico" }),
      ],
      people: PEOPLE,
      week: WEEK,
    });
    expect(cards.map((card) => card.title)).toEqual(["Bad putzen", "Fenster", "Staubsaugen", "Woche"]);
    expect(cards[1].person?.name).toBe("Nico");
    expect(cards.at(-1)?.tagline).toBe("3 offen · 2 erledigt");
  });

  it("bleibt ohne offene Punkte ruhig", () => {
    const cards = weekStageCards({ openTasks: [], people: PEOPLE, week: { ...WEEK, openCount: 0 } });
    expect(cards[0].title).toBe("Diese Woche ist nichts offen");
    expect(cards.map((card) => card.id)).toEqual(["week-quiet", "week-plan", "week-today"]);
  });
});
