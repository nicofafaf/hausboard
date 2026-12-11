import { describe, expect, it } from "vitest";
import { compareDuelCards, duelResultText, duelStage, type DuelCard } from "./duel";

function card(stage: DuelCard["stage"], timeMinutes: number | null): DuelCard {
  return { recipeId: `r-${stage}-${timeMinutes}`, name: "Gericht", stage, timeMinutes };
}

describe("Koch-Duell", () => {
  it("lässt die höhere Stufe gewinnen", () => {
    expect(compareDuelCards(card("gold", 90), card("festessen", 10))).toBe("a");
    expect(compareDuelCards(card("alltag", 10), card("beliebt", 90))).toBe("b");
  });

  it("nimmt bei gleicher Stufe die kürzere Zeit", () => {
    expect(compareDuelCards(card("beliebt", 20), card("beliebt", 25))).toBe("a");
    expect(compareDuelCards(card("beliebt", 25), card("beliebt", 20))).toBe("b");
  });

  it("gibt bei Stufe und Zeit Gleichstand", () => {
    expect(compareDuelCards(card("besonders", 30), card("besonders", 30))).toBe("tie");
    expect(compareDuelCards(card("besonders", null), card("besonders", null))).toBe("tie");
  });

  it("wertet eine fehlende Zeit nicht als kürzer", () => {
    expect(compareDuelCards(card("festessen", null), card("festessen", 40))).toBe("b");
    expect(compareDuelCards(card("festessen", 40), card("festessen", null))).toBe("a");
  });

  it("liest nur bekannte Stufen", () => {
    expect(duelStage("gold")).toBe("gold");
    expect(duelStage("unbekannt")).toBe("alltag");
    expect(duelStage(null)).toBe("alltag");
  });

  it("nennt den Gewinner oder den Gleichstand", () => {
    expect(
      duelResultText({ outcome: "a", playerAName: "Nico", playerBName: "Selina" }),
    ).toBe("Nico gewinnt.");
    expect(
      duelResultText({ outcome: "tie", playerAName: "Nico", playerBName: "Selina" }),
    ).toBe("Gleichstand.");
  });
});
