import { describe, expect, it } from "vitest";
import type { DrawRecipe } from "../wochenpack/stages";
import {
  ALL_CHESTS,
  CHEST_BY_ID,
  CHEST_ORDER,
  CHEST_SOUNDS,
  KISTEN_ORDER,
  MYTHIC_DRAW_MS,
  PRISM_VARIANTS,
  UPPER_CHESTS,
  canOpenChest,
  chestPrice,
  chestRequiresKey,
  chestSoundLengthMs,
  drawKistenDish,
  drawMythicDish,
  highlightChancePercent,
  mythicDurationFor,
  pickPrismVariant,
  priceLabel,
  prismVariantById,
  probabilityRows,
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

function corpus(): DrawRecipe[] {
  const rows: DrawRecipe[] = [];
  for (let index = 0; index < 80; index += 1) rows.push(recipe(`a-${index}`, { timeMinutes: 10, costCents: 60 }));
  for (let index = 0; index < 40; index += 1) {
    rows.push(recipe(`f-${index}`, { timeMinutes: 45, costCents: 320, box: 4, group: "Ofengerichte mit Fleisch & Geflügel" }));
  }
  for (let index = 0; index < 20; index += 1) {
    rows.push(
      recipe(`g-${index}`, {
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

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

describe("Kistenstufen 6 und 7", () => {
  it("erweitert die Staffel um Regenbogen und Mythic, ohne die unteren fünf zu verschieben", () => {
    expect(CHEST_ORDER).toHaveLength(5);
    expect(KISTEN_ORDER).toEqual([
      "nachttisch",
      "alltag",
      "feierabend",
      "festtag",
      "gold",
      "regenbogen",
      "mythic",
    ]);
    expect(ALL_CHESTS).toHaveLength(7);
    expect(UPPER_CHESTS.map((chest) => chest.label)).toEqual(["Regenbogen-Kiste", "Mythic-Kiste"]);
    expect(CHEST_BY_ID.regenbogen.order).toBe(6);
    expect(CHEST_BY_ID.mythic.order).toBe(7);
  });

  it("setzt die Regenbogen-Kiste auf 250 Taler mit sehr hoher Highlight-Chance und Farbvariante", () => {
    expect(CHEST_BY_ID.regenbogen.price).toBe(250);
    expect(chestPrice("regenbogen", false)).toBe(250);
    expect(chestPrice("regenbogen", true)).toBe(250);
    expect(priceLabel("regenbogen")).toBe("250 Taler");
    expect(CHEST_BY_ID.regenbogen.highlightWord).toBe("sehr hoch");
    expect(highlightChancePercent("regenbogen")).toBeGreaterThanOrEqual(85);
    expect(CHEST_BY_ID.regenbogen.weights.reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 5);
    expect(probabilityRows("regenbogen")).toHaveLength(5);
    expect(CHEST_BY_ID.regenbogen.material).toBe("prisma");
    // Farbvarianten sind gedeckt, kein Neon.
    expect(PRISM_VARIANTS.length).toBeGreaterThanOrEqual(4);
    for (const variant of PRISM_VARIANTS) {
      expect(variant.tint).toMatch(/^#[0-9a-f]{6}$/i);
      expect(prismVariantById(variant.id)?.label).toBe(variant.label);
    }
    expect(pickPrismVariant(() => 0).id).toBe(PRISM_VARIANTS[0].id);
    expect(pickPrismVariant(() => 0.999).id).toBe(PRISM_VARIANTS[PRISM_VARIANTS.length - 1].id);
    expect(prismVariantById(null)).toBeNull();
  });

  it("macht die Mythic-Kiste unkäuflich mit Talern: nur Schlüssel öffnen sie", () => {
    expect(chestRequiresKey("mythic")).toBe(true);
    expect(chestRequiresKey("regenbogen")).toBe(false);
    expect(chestRequiresKey("gold")).toBe(false);
    expect(priceLabel("mythic")).toBe("Nur mit Mythic-Schlüssel");
    expect(chestPrice("mythic", false)).toBe(0);
    expect(canOpenChest("mythic", 99999, false, 0)).toBe(false);
    expect(canOpenChest("mythic", 0, false, 1)).toBe(true);
    expect(canOpenChest("regenbogen", 249, false, 5)).toBe(false);
    expect(canOpenChest("regenbogen", 250, false, 0)).toBe(true);
    expect(CHEST_BY_ID.mythic.highlightWord).toBe("sehr hoch");
    expect(highlightChancePercent("mythic")).toBe(100);
    expect(CHEST_BY_ID.mythic.weights.reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 5);
  });

  it("zieht aus der Mythic-Kiste garantiert Festessen oder Goldstück", () => {
    const rows = corpus();
    const random = seeded(20261222);
    for (let run = 0; run < 300; run += 1) {
      const drawn = drawKistenDish(rows, "mythic", random);
      expect(["festessen", "gold"]).toContain(drawn.stage);
    }
  });

  it("zieht für die Mythic-Kiste ein mythisches Gericht aus der höchsten Stufe", () => {
    const rows = corpus();
    const random = seeded(7);
    for (let run = 0; run < 50; run += 1) {
      const mythic = drawMythicDish(rows, random);
      expect(mythic.stage).toBe("gold");
      expect(mythic.recipe.id.startsWith("g-")).toBe(true);
    }
    // Allergien sperren hart, auch beim mythischen Gericht.
    const onlyGold = rows.filter((entry) => entry.id.startsWith("g-"));
    onlyGold[0].ingredients = [{ name: "Erdnuss" }];
    const people = [{ id: "p1", name: "Ada", allergies: ["Erdnuss"], dislikes: [] }];
    const safe = drawMythicDish(onlyGold, seeded(3), { people });
    expect(safe.recipe.id).not.toBe(onlyGold[0].id);
  });

  it("gibt der Mythic-Bühne 6 bis 8 Sekunden und eigener Klangfolge", () => {
    expect(mythicDurationFor()).toBe(MYTHIC_DRAW_MS);
    expect(mythicDurationFor()).toBeGreaterThanOrEqual(6000);
    expect(mythicDurationFor()).toBeLessThanOrEqual(8000);
    const regenLength = chestSoundLengthMs(CHEST_SOUNDS.regenbogen.stop);
    const mythicLength = chestSoundLengthMs(CHEST_SOUNDS.mythic.stop);
    expect(regenLength).toBeGreaterThan(0);
    expect(mythicLength).toBeGreaterThan(regenLength);
    for (const id of ["regenbogen", "mythic"] as const) {
      for (const phase of ["open", "stop"] as const) {
        expect(CHEST_SOUNDS[id][phase].notes.length).toBeGreaterThan(0);
        expect(CHEST_SOUNDS[id][phase].notes.every((note) => note.freq > 0 && note.ms > 0)).toBe(true);
      }
    }
  });
});
