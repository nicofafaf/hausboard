import { describe, expect, it } from "vitest";
import {
  CATCHUP_MS,
  berlinHour,
  buildWeekCard,
  closeFor,
  shouldCatchUpClose,
  shouldShowClose,
  weekCardFor,
} from "./abschluss";
import type { WahrheitPerson } from "./wahrheit";

const LAST = { personId: "nico", personName: "Nico", title: "Küche wischen" };

function person(name: string, points: number): WahrheitPerson {
  return {
    personId: name.toLowerCase(),
    name,
    points,
    done: 1,
    today: 0,
    doneToday: 0,
    expectation: 10,
    percent: points / 10,
    above: false,
  };
}

describe("Tagesabschluss", () => {
  it("kommt nicht, solange Pflicht offen ist", () => {
    expect(closeFor({ mustCount: 2, openCount: 5, lastDone: LAST })).toBeNull();
  });

  it("sagt „Heute geschafft“, wenn nichts mehr offen ist", () => {
    const close = closeFor({ mustCount: 0, openCount: 0, lastDone: LAST });
    expect(close).toMatchObject({
      kind: "all",
      title: "Heute geschafft.",
      line: "Alles ist weg.",
      personName: "Nico",
      whoLine: "Nico hat das Letzte erledigt.",
    });
  });

  it("sagt „Das Nötige ist weg“, wenn nur Freiwilliges offen ist", () => {
    const close = closeFor({ mustCount: 0, openCount: 3, lastDone: LAST });
    expect(close).toMatchObject({
      kind: "rest",
      title: "Das Nötige ist weg.",
      line: "3 freiwillig offen.",
    });
  });

  it("kommt ohne bekannte Person ohne Namen aus", () => {
    const close = closeFor({ mustCount: 0, openCount: 0, lastDone: null });
    expect(close?.line).toBe("Alles ist weg.");
    expect(close?.personName).toBeNull();
    expect(close?.whoLine).toBeNull();
  });
});

describe("Auslöser", () => {
  const base = {
    dayKey: "2026-12-12" as const,
    mustBefore: 1,
    mustNow: 0,
    openBefore: 4,
    openNow: 3,
  };

  it("zeigt den Abschluss, wenn Pflicht auf 0 fällt", () => {
    expect(shouldShowClose({ ...base, shownOn: null })).toBe(true);
  });

  it("zeigt ihn, wenn alles auf 0 fällt, auch ohne Pflicht", () => {
    expect(
      shouldShowClose({ ...base, mustBefore: 0, mustNow: 0, openBefore: 1, openNow: 0, shownOn: null }),
    ).toBe(true);
  });

  it("zeigt ihn nicht, wenn nichts auf 0 fällt", () => {
    expect(shouldShowClose({ ...base, mustBefore: 2, mustNow: 1, openBefore: 5, openNow: 4, shownOn: null })).toBe(
      false,
    );
  });

  it("zeigt ihn nicht, wenn nie etwas offen war", () => {
    expect(
      shouldShowClose({ ...base, mustBefore: 0, mustNow: 0, openBefore: 0, openNow: 0, shownOn: null }),
    ).toBe(false);
  });

  it("zeigt ihn am selben Tag nicht noch einmal", () => {
    expect(shouldShowClose({ ...base, shownOn: "2026-12-12" })).toBe(false);
  });

  it("beginnt nach 23:59 einen neuen Tag", () => {
    expect(shouldShowClose({ ...base, shownOn: "2026-12-11" })).toBe(true);
  });
});

describe("Nachholen", () => {
  const now = Date.parse("2026-12-12T21:40:00.000Z");
  const base = {
    dayKey: "2026-12-12" as const,
    mustNow: 0,
    clearedAt: "2026-12-12T20:40:00.000Z",
    now,
    shownOn: null,
  };

  it("holt den Abschluss nach, wenn der Fall eine Stunde her ist", () => {
    expect(shouldCatchUpClose(base)).toBe(true);
  });

  it("holt ihn nicht nach, wenn der Fall älter als drei Stunden ist", () => {
    expect(shouldCatchUpClose({ ...base, clearedAt: new Date(now - CATCHUP_MS - 60_000).toISOString() })).toBe(
      false,
    );
    expect(shouldCatchUpClose({ ...base, clearedAt: new Date(now - CATCHUP_MS).toISOString() })).toBe(true);
  });

  it("holt ihn nicht nach, solange Pflicht offen ist", () => {
    expect(shouldCatchUpClose({ ...base, mustNow: 1 })).toBe(false);
  });

  it("holt ihn am selben Tag nicht noch einmal", () => {
    expect(shouldCatchUpClose({ ...base, shownOn: "2026-12-12" })).toBe(false);
    expect(shouldCatchUpClose({ ...base, shownOn: "2026-12-11" })).toBe(true);
  });

  it("holt nichts nach ohne Marke oder mit kaputter Marke", () => {
    expect(shouldCatchUpClose({ ...base, clearedAt: null })).toBe(false);
    expect(shouldCatchUpClose({ ...base, clearedAt: "gestern" })).toBe(false);
  });

  it("holt nichts nach, wenn die Marke in der Zukunft liegt", () => {
    expect(shouldCatchUpClose({ ...base, clearedAt: new Date(now + 60_000).toISOString() })).toBe(false);
  });
});

describe("Wochenkarte", () => {
  const people = [person("Nico", 20), person("Selina", 12), person("Lukas", 4)];

  it("kommt nur Sonntag ab 18:00", () => {
    expect(buildWeekCard(people, new Date("2026-12-13T16:59:00Z"), "2026-12-13")).toBeNull();
    expect(buildWeekCard(people, new Date("2026-12-13T17:00:00Z"), "2026-12-13")).not.toBeNull();
    expect(buildWeekCard(people, new Date("2026-12-14T18:00:00Z"), "2026-12-14")).toBeNull();
  });

  it("nennt die meisten und die wenigsten", () => {
    const card = buildWeekCard(people, new Date("2026-12-13T18:00:00Z"), "2026-12-13");
    expect(card?.mostNames).toEqual(["Nico"]);
    expect(card?.leastNames).toEqual(["Lukas"]);
    expect(card?.sentence).toBe("Nico hat diese Woche am meisten übernommen.");
    expect(card?.people.map((row) => row.points)).toEqual([20, 12, 4]);
  });

  it("teilt bei Gleichstand", () => {
    const card = buildWeekCard(
      [person("Nico", 10), person("Selina", 10), person("Lukas", 2)],
      new Date("2026-12-13T18:00:00Z"),
      "2026-12-13",
    );
    expect(card?.sentence).toBe("Nico und Selina haben diese Woche gleich viel übernommen.");
  });

  it("bleibt ruhig, wenn niemand Punkte hat", () => {
    const card = buildWeekCard(
      [person("Nico", 0), person("Selina", 0)],
      new Date("2026-12-13T18:00:00Z"),
      "2026-12-13",
    );
    expect(card?.sentence).toBe("Diese Woche hat noch niemand Punkte gesammelt.");
  });

  it("gibt es für den Rückblick an jedem Tag", () => {
    const people = [person("Nico", 20), person("Selina", 12)];
    expect(weekCardFor(people)?.mostNames).toEqual(["Nico"]);
    expect(weekCardFor([])).toBeNull();
  });

  it("rechnet die Berliner Stunde", () => {
    expect(berlinHour(new Date("2026-12-13T17:00:00Z"))).toBe(18);
    expect(berlinHour(new Date("2026-12-13T16:59:00Z"))).toBe(17);
  });
});
