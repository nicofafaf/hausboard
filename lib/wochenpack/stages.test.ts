import { describe, expect, it } from "vitest";
import {
  BOXES,
  REEL_SIZE,
  REEL_STOP_INDEX,
  STAGE_ORDER,
  STAGE_WEIGHTS,
  buildReel,
  classifyStage,
  drawPack,
  type DrawRecipe,
} from "./stages";

function recipe(id: string, overrides: Partial<DrawRecipe> = {}): DrawRecipe {
  return {
    id,
    name: `Gericht ${id}`,
    box: 1,
    group: "Suppen",
    timeMinutes: 25,
    costCents: 150,
    tags: "",
    ...overrides,
  };
}

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function corpus(): DrawRecipe[] {
  const rows: DrawRecipe[] = [];
  for (let index = 0; index < 900; index += 1) {
    rows.push(
      recipe(`a-${index}`, {
        timeMinutes: 5 + (index % 24),
        costCents: 20 + (index % 90),
        box: 1 + (index % 3),
        group: index % 3 === 0 ? "Suppen" : index % 3 === 1 ? "Nudeln, Pasta & Maultaschen" : "Salat",
      }),
    );
  }
  for (let index = 0; index < 240; index += 1) {
    rows.push(
      recipe(`m-${index}`, {
        timeMinutes: 30 + (index % 6),
        costCents: 180 + (index % 70),
        box: 2,
        group: "Nudeln, Pasta & Maultaschen",
      }),
    );
  }
  for (let index = 0; index < 80; index += 1) {
    rows.push(
      recipe(`b-${index}`, {
        timeMinutes: 40 + (index % 30),
        costCents: 300 + (index % 180),
        box: 4,
        group: "Ofengerichte mit Fleisch & Geflügel",
      }),
    );
  }
  for (let index = 0; index < 14; index += 1) {
    rows.push(
      recipe(`c-${index}`, {
        timeMinutes: 80 + index,
        costCents: 500 + index * 10,
        box: 5,
        group: "Gans, Ente & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
  return rows;
}

describe("Wochenpack-Stufen", () => {
  it("kennt fünf Stufen mit fester Reihenfolge und Gewichten", () => {
    expect(STAGE_ORDER).toEqual(["alltag", "beliebt", "besonders", "festessen", "gold"]);
    expect(STAGE_WEIGHTS.alltag).toEqual([79.9, 16, 3.2, 0.64, 0.26]);
    expect(STAGE_WEIGHTS.alltag.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(100, 5);
    expect(BOXES.map((box) => box.id)).toEqual(["alltag", "feierabend", "festtag"]);
    expect(BOXES.find((box) => box.id === "alltag")?.price).toBe(0);
  });

  it("ordnet Gerichte aus Zeit, Kosten, Tags, Box und Gruppe zu", () => {
    expect(classifyStage(recipe("alltag", { timeMinutes: 12, costCents: 80 }))).toBe("alltag");
    expect(classifyStage(recipe("beliebt", { timeMinutes: 35, costCents: 200 }))).toBe("beliebt");
    expect(
      classifyStage(recipe("besonders", { timeMinutes: 40, costCents: 350, box: 4 })),
    ).toBe("besonders");
    expect(
      classifyStage(recipe("fest", { timeMinutes: 45, costCents: 360, box: 4, tags: "Sonntag" })),
    ).toBe("festessen");
    expect(
      classifyStage(recipe("gold", { timeMinutes: 120, costCents: 900, box: 5, tags: "Sonntag" })),
    ).toBe("gold");
  });

  it("zieht sieben verschiedene Gerichte und trifft die Gewichte je Stufe", () => {
    const rows = corpus();
    const random = seeded(20261211);
    const counts = new Map<string, number>();
    let total = 0;
    for (let run = 0; run < 10_000; run += 1) {
      const drawn = drawPack(rows, "alltag", random);
      expect(drawn).toHaveLength(7);
      expect(new Set(drawn.map((card) => card.recipe.id)).size).toBe(7);
      for (const card of drawn) {
        counts.set(card.stage, (counts.get(card.stage) ?? 0) + 1);
        total += 1;
      }
    }
    STAGE_ORDER.forEach((stage, index) => {
      const actual = ((counts.get(stage) ?? 0) / total) * 100;
      expect(Math.abs(actual - STAGE_WEIGHTS.alltag[index])).toBeLessThan(1);
    });
  });

  it("baut 40 echte Reel-Felder mit dem Ziel an der Stopp-Position", () => {
    const rows = corpus();
    const drawn = drawPack(rows, "alltag", seeded(7));
    const target = drawn[0];
    const reel = buildReel(rows, target, seeded(8));
    expect(reel).toHaveLength(REEL_SIZE);
    expect(REEL_STOP_INDEX).toBe(33);
    expect(reel[REEL_STOP_INDEX]).toMatchObject({
      id: target.recipe.id,
      name: target.recipe.name,
      stage: target.stage,
    });
    expect(new Set(reel.map((entry) => entry.id)).size).toBe(REEL_SIZE);
    expect(reel.every((entry) => entry.name.length > 0 && entry.timeMinutes !== null)).toBe(true);
  });

  it("gibt bei kleinem Vorrat nie ein Gericht doppelt aus", () => {
    const rows = Array.from({ length: 7 }, (_, index) => recipe(`small-${index}`));
    const drawn = drawPack(rows, "alltag", seeded(9));
    expect(new Set(drawn.map((card) => card.recipe.id)).size).toBe(7);
  });
});
