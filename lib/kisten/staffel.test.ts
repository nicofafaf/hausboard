import { describe, expect, it } from "vitest";
import { REEL_STOP_INDEX, STAGE_ORDER, type DrawRecipe, type StageId } from "../wochenpack/stages";
import {
  CHESTS,
  CHEST_BY_ID,
  CHEST_ORDER,
  CHEST_SOUNDS,
  chestPrice,
  chestSoundLengthMs,
  drawDurationFor,
  drawKistenDish,
  OPEN_MS,
  STOP_HOLD_MS,
  buildKistenReel,
  highlightChancePercent,
  isRareStage,
  priceLabel,
  probabilityRows,
  reelDurationFor,
} from "./staffel";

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
  for (let index = 0; index < 600; index += 1) {
    rows.push(
      recipe(`a-${index}`, {
        timeMinutes: 8 + (index % 10),
        costCents: 40 + (index % 40),
        box: 1,
        group: "Salat",
      }),
    );
  }
  for (let index = 0; index < 300; index += 1) {
    rows.push(
      recipe(`b-${index}`, {
        timeMinutes: 30 + (index % 4),
        costCents: 190 + (index % 40),
        box: 2,
        group: "Nudeln, Pasta & Maultaschen",
      }),
    );
  }
  for (let index = 0; index < 120; index += 1) {
    rows.push(
      recipe(`c-${index}`, {
        timeMinutes: 40 + (index % 10),
        costCents: 300 + (index % 80),
        box: 4,
        group: "Ofengerichte mit Fleisch & Geflügel",
      }),
    );
  }
  for (let index = 0; index < 60; index += 1) {
    rows.push(
      recipe(`d-${index}`, {
        timeMinutes: 45 + (index % 10),
        costCents: 360 + (index % 60),
        box: 4,
        group: "Ofengerichte mit Fleisch & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
  for (let index = 0; index < 30; index += 1) {
    rows.push(
      recipe(`e-${index}`, {
        timeMinutes: 120,
        costCents: 900,
        box: 5,
        group: "Gans, Ente & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
  return rows;
}

describe("Kistenstaffel", () => {
  it("hat fünf Kisten in fester Reihenfolge und Preisstaffel", () => {
    expect(CHEST_ORDER).toEqual(["nachttisch", "alltag", "feierabend", "festtag", "gold"]);
    expect(CHESTS.map((chest) => chest.label)).toEqual([
      "Nachttischkiste",
      "Alltagskiste",
      "Feierabendkiste",
      "Festtagskiste",
      "Goldene Kiste",
    ]);
    expect(CHEST_BY_ID.nachttisch.price).toBe(10);
    expect(CHEST_BY_ID.alltag.price).toBe(0);
    expect(CHEST_BY_ID.alltag.followPrice).toBe(15);
    expect(CHEST_BY_ID.feierabend.price).toBe(25);
    expect(CHEST_BY_ID.festtag.price).toBe(80);
    expect(CHEST_BY_ID.gold.price).toBe(150);
  });

  it("lässt die Alltagskiste einmal pro Woche gratis und danach 15 Taler kosten", () => {
    expect(chestPrice("alltag", false)).toBe(0);
    expect(chestPrice("alltag", true)).toBe(15);
    expect(priceLabel("alltag", false)).toContain("Gratis");
    expect(priceLabel("alltag", true)).toBe("15 Taler");
    for (const chest of CHESTS.filter((entry) => !entry.freePerWeek)) {
      expect(chestPrice(chest.id, false)).toBe(chest.price);
      expect(chestPrice(chest.id, true)).toBe(chest.price);
    }
  });

  it("verteilt jede Kiste auf 100 Prozent und öffnet die Chancen", () => {
    for (const chest of CHESTS) {
      expect(chest.weights.reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 5);
      const rows = probabilityRows(chest.id);
      expect(rows.map((row) => row.stage)).toEqual([...STAGE_ORDER]);
      expect(rows.reduce((sum, row) => sum + row.percent, 0)).toBeCloseTo(100, 5);
    }
  });

  it("macht teure Kisten riskanter und die Highlight-Chance größer", () => {
    const chances = CHEST_ORDER.map((id) => highlightChancePercent(id));
    expect(chances).toEqual([...chances].sort((a, b) => a - b));
    expect(highlightChancePercent("nachttisch")).toBeLessThan(1);
    expect(highlightChancePercent("alltag")).toBeLessThan(highlightChancePercent("feierabend"));
    expect(highlightChancePercent("feierabend")).toBeLessThan(highlightChancePercent("festtag"));
    expect(highlightChancePercent("festtag")).toBeLessThan(highlightChancePercent("gold"));
    expect(highlightChancePercent("gold")).toBeGreaterThanOrEqual(80);
    expect(CHEST_BY_ID.nachttisch.highlightWord).toBe("sehr selten");
    expect(CHEST_BY_ID.gold.highlightWord).toBe("sehr hoch");
  });

  it("zeigt das Material als Stufe: matt, Messing, poliertes Gold", () => {
    expect(CHEST_BY_ID.nachttisch.material).toBe("matt");
    expect(CHEST_BY_ID.alltag.material).toBe("matt");
    expect(CHEST_BY_ID.feierabend.material).toBe("messing");
    expect(CHEST_BY_ID.festtag.material).toBe("messing");
    expect(CHEST_BY_ID.gold.material).toBe("poliert");
  });

  it("hält die Zieh-Dauer nach Seltenheit ein", () => {
    for (const stage of ["alltag", "beliebt"] as const) {
      expect(drawDurationFor(stage)).toBeGreaterThanOrEqual(1500);
      expect(drawDurationFor(stage)).toBeLessThanOrEqual(2000);
    }
    expect(drawDurationFor("besonders")).toBeGreaterThanOrEqual(2500);
    expect(drawDurationFor("besonders")).toBeLessThanOrEqual(3000);
    for (const stage of ["festessen", "gold"] as const) {
      expect(drawDurationFor(stage)).toBeGreaterThanOrEqual(4000);
      expect(drawDurationFor(stage)).toBeLessThanOrEqual(5000);
    }
    expect(reelDurationFor("gold")).toBeGreaterThan(reelDurationFor("alltag"));
    expect(OPEN_MS + reelDurationFor("gold") + STOP_HOLD_MS).toBe(drawDurationFor("gold"));
    expect(isRareStage("beliebt")).toBe(false);
    expect(isRareStage("besonders")).toBe(true);
    expect(isRareStage("festessen")).toBe(true);
    expect(isRareStage("gold")).toBe(true);
  });

  it("gibt jeder Kiste einen eigenen Klang, die Goldene klingt am längsten nach", () => {
    const lengths = CHEST_ORDER.map((id) => chestSoundLengthMs(CHEST_SOUNDS[id].stop));
    expect(new Set(lengths).size).toBe(CHEST_ORDER.length);
    expect(Math.max(...lengths)).toBe(lengths[CHEST_ORDER.indexOf("gold")]);
    expect(lengths[CHEST_ORDER.indexOf("gold")]).toBeGreaterThan(1000);
    // Klopfen der Nachttischkiste ist am kürzesten.
    expect(Math.min(...lengths)).toBe(lengths[CHEST_ORDER.indexOf("nachttisch")]);
    for (const id of CHEST_ORDER) {
      for (const phase of ["open", "stop"] as const) {
        const sound = CHEST_SOUNDS[id][phase];
        expect(sound.notes.length).toBeGreaterThan(0);
        expect(sound.notes.every((note) => note.freq > 0 && note.ms > 0)).toBe(true);
      }
    }
  });

  it("zieht nach den offenen Gewichten der Kiste", () => {
    const rows = corpus();
    const random = seeded(20261222);
    const runs = 3000;
    for (const chestId of CHEST_ORDER) {
      const counts = new Map<StageId, number>();
      for (let run = 0; run < runs; run += 1) {
        const drawn = drawKistenDish(rows, chestId, random);
        counts.set(drawn.stage, (counts.get(drawn.stage) ?? 0) + 1);
      }
      STAGE_ORDER.forEach((stage, index) => {
        const actual = ((counts.get(stage) ?? 0) / runs) * 100;
        expect(Math.abs(actual - CHEST_BY_ID[chestId].weights[index])).toBeLessThan(2);
      });
    }
  }, 15000);

  it("sperrt Allergien und meidet alte Gerichte, wenn frische da sind", () => {
    const rows: DrawRecipe[] = Array.from({ length: 12 }, (_, index) =>
      recipe(`r-${index}`, { ingredients: index === 0 ? [{ name: "Erdnuss" }] : [{ name: "Reis" }] }),
    );
    const people = [
      { id: "p1", name: "Ada", allergies: ["Erdnuss"], dislikes: [] },
    ];
    const drawn = drawKistenDish(rows, "gold", seeded(3), {
      people,
      historyIds: rows.slice(1, 11).map((entry) => entry.id),
    });
    expect(drawn.recipe.id).not.toBe("r-0");
    expect(drawn.recipe.id).toBe("r-11");
  });

  it("baut ein Band mit 40 echten Gerichten und dem Ziel an der Stopp-Position", () => {
    const rows = corpus();
    const target = drawKistenDish(rows, "festtag", seeded(5));
    const reel = buildKistenReel(rows, target, "festtag", seeded(6));
    expect(reel).toHaveLength(40);
    expect(REEL_STOP_INDEX).toBe(33);
    expect(reel[REEL_STOP_INDEX]).toMatchObject({
      id: target.recipe.id,
      name: target.recipe.name,
      stage: target.stage,
    });
    expect(new Set(reel.map((entry) => entry.id)).size).toBe(40);
    expect(reel.some((entry) => entry.stage === "alltag")).toBe(false);
  });

  it("bricht auch bei kleiner Speisekarte nicht ab", () => {
    const rows = [recipe("only", { timeMinutes: 10, costCents: 60 })];
    const drawn = drawKistenDish(rows, "gold", seeded(1));
    expect(drawn.recipe.id).toBe("only");
    const reel = buildKistenReel(rows, drawn, "gold", seeded(2));
    expect(reel).toHaveLength(40);
    expect(reel[REEL_STOP_INDEX].id).toBe("only");
  });
});
