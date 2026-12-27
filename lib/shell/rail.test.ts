import { describe, expect, it } from "vitest";
import { AREAS } from "./areas";
import { activeRailTitle, buildRail } from "./rail";

describe("Schiene unten", () => {
  it("hat fünf Segmente mit den Bereichsnamen", () => {
    const rail = buildRail(0);
    expect(rail).toHaveLength(5);
    expect(rail.map((item) => item.title)).toEqual(["Heute", "Alltag", "Küche", "Spiele", "Haus"]);
    expect(rail.map((item) => item.id)).toEqual(AREAS.map((area) => area.id));
  });

  it("markiert genau ein Segment als aktiv", () => {
    for (let index = 0; index < 5; index += 1) {
      const rail = buildRail(index);
      expect(rail.filter((item) => item.active)).toHaveLength(1);
      expect(rail[index].active).toBe(true);
      expect(activeRailTitle(rail)).toBe(AREAS[index].title);
    }
  });

  it("beschriftet nicht mit einer Zahl", () => {
    const titles = buildRail(2).map((item) => item.title);
    for (const title of titles) expect(title).not.toMatch(/\d/);
  });

  it("bleibt bei ungültigen Indizes stabil", () => {
    expect(buildRail(-3).find((item) => item.active)?.title).toBe("Heute");
    expect(buildRail(99).find((item) => item.active)?.title).toBe("Haus");
  });
});
