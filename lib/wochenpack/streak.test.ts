import { describe, expect, it } from "vitest";
import { countCookStreak } from "./streak";

describe("Kochserie", () => {
  it("zählt die laufende und die Vorwochen", () => {
    expect(countCookStreak(["2026-W50", "2026-W49", "2026-W48"], "2026-12-09")).toBe(3);
  });

  it("bricht bei einer leeren Woche ab", () => {
    expect(countCookStreak(["2026-W50", "2026-W48"], "2026-12-09")).toBe(1);
  });

  it("lässt die laufende Woche offen, ohne die Serie zu brechen", () => {
    expect(countCookStreak(["2026-W49", "2026-W48"], "2026-12-09")).toBe(2);
  });

  it("beginnt bei null, wenn auch die Vorwoche leer ist", () => {
    expect(countCookStreak(["2026-W48"], "2026-12-09")).toBe(0);
  });
});
