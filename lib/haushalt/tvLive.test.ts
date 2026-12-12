import { describe, expect, it } from "vitest";
import { tvHaushaltStamp, type TvHouseView } from "./tvEvening";

function view(overrides: Partial<TvHouseView> = {}): TvHouseView {
  const base: TvHouseView = {
    openCount: 28,
    mustCount: 5,
    points: 71,
    sentence: "Noch 28 offen. 5 davon müssen heute weg.",
    started: true,
    lastDone: null,
    weekCard: null,
    weekReview: null,
    clearedAt: null,
    stage: [],
    people: [
      {
        personId: "nico",
        name: "Nico",
        points: 0,
        done: 0,
        today: 0,
        doneToday: 0,
        expectation: 25,
        percent: 0,
        above: false,
      },
      {
        personId: "lukas",
        name: "Lukas",
        points: 5,
        done: 1,
        today: 0,
        doneToday: 0,
        expectation: 25,
        percent: 0.2,
        above: false,
      },
    ],
    tasks: [
      {
        id: "w-garten",
        title: "Garten",
        points: 5,
        areaName: "Garten",
        overdue: false,
        lastByName: null,
        lastDays: null,
        personName: null,
      },
    ],
    pages: [],
  };
  return { ...base, ...overrides };
}

describe("Stempel für die Live-Abfrage", () => {
  it("bleibt gleich, solange sich nichts ändert", () => {
    expect(tvHaushaltStamp(view())).toBe(tvHaushaltStamp(view()));
  });

  it("ändert sich, wenn eine Person Punkte bekommt", () => {
    const before = tvHaushaltStamp(view());
    const after = tvHaushaltStamp(
      view({
        people: [
          {
            personId: "nico",
            name: "Nico",
            points: 3,
            done: 1,
            today: 3,
            doneToday: 1,
            expectation: 25,
            percent: 0.12,
            above: false,
          },
          {
            personId: "lukas",
            name: "Lukas",
            points: 5,
            done: 1,
            today: 0,
            doneToday: 0,
            expectation: 25,
            percent: 0.2,
            above: false,
          },
        ],
      }),
    );
    expect(after).not.toBe(before);
  });

  it("ändert sich, wenn eine Person andere Aufgaben bekommt", () => {
    const before = tvHaushaltStamp(view());
    expect(
      tvHaushaltStamp(
        view({ stage: [{ personId: "nico", name: "Nico", must: 1, tasks: [{ id: "w-garten", title: "Garten", overdue: false }] }] }),
      ),
    ).not.toBe(before);
  });

  it("ändert sich, wenn der Abschluss nachgeholt werden kann", () => {
    const before = tvHaushaltStamp(view());
    expect(tvHaushaltStamp(view({ clearedAt: "2026-12-12T21:40:00.000Z" }))).not.toBe(before);
  });

  it("ändert sich, wenn der Satz oder eine Aufgabe anders ist", () => {
    const before = tvHaushaltStamp(view());
    expect(tvHaushaltStamp(view({ sentence: "Heute ist alles weg." }))).not.toBe(before);
    expect(tvHaushaltStamp(view({ tasks: [] }))).not.toBe(before);
  });

  it("ist kurz genug für einen Kopfzeilen-Vergleich", () => {
    expect(tvHaushaltStamp(view()).length).toBeLessThan(12);
  });
});
