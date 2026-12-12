import { describe, expect, it } from "vitest";
import {
  cookable,
  headWord,
  ingredientInStock,
  isSpice,
  missingIngredients,
  normalizeName,
} from "./stock";

describe("Bestand prüfen", () => {
  it("normalisiert Umlaute und Groß-/Kleinschreibung", () => {
    expect(normalizeName("Möhren")).toBe("mohren");
    expect(normalizeName("KÄSE")).toBe("kase");
    expect(normalizeName("Weißkohl")).toBe("weisskohl");
    expect(ingredientInStock("Möhren", ["Mohren"])).toBe(true);
    expect(ingredientInStock("Käse", ["Kase"])).toBe(true);
    expect(ingredientInStock("Tomaten", ["tomaten"])).toBe(true);
  });

  it("nimmt das Grundwort: „Passierte Tomaten“ passt zu „Tomaten“", () => {
    expect(headWord("Passierte Tomaten")).toBe("tomaten");
    expect(ingredientInStock("Passierte Tomaten", ["Tomaten"])).toBe(true);
    expect(ingredientInStock("Kokosmilch", ["Milch"])).toBe(false);
  });

  it("toleriert die einfache Mehrzahl", () => {
    expect(ingredientInStock("Zwiebeln", ["Zwiebel"])).toBe(true);
    expect(ingredientInStock("Tomate", ["Tomaten"])).toBe(true);
    expect(ingredientInStock("Äpfel", ["Apfel"])).toBe(true);
  });

  it("zählt reine Gewürze immer als da", () => {
    for (const spice of ["Salz", "Pfeffer", "Öl", "Zucker", "Mehl", "Wasser"]) {
      expect(isSpice(spice)).toBe(true);
      expect(ingredientInStock(spice, [])).toBe(true);
    }
    expect(isSpice("Sahne")).toBe(false);
    expect(ingredientInStock("Sahne", [])).toBe(false);
  });

  it("zählt genau die fehlenden Zutaten", () => {
    const missing = missingIngredients(
      ["Tomaten", "Sahne", "Salz", "Hackfleisch", "Sahne"],
      ["Tomaten", "Hackfleisch"],
    );
    expect(missing).toEqual(["Sahne"]);
  });

  it("sagt, ob ein Gericht kochbar ist", () => {
    expect(cookable(["Tomaten", "Salz"], ["Tomaten"]).canCook).toBe(true);
    const result = cookable(["Tomaten", "Sahne", "Basilikum"], ["Tomaten"]);
    expect(result.canCook).toBe(false);
    expect(result.missing).toEqual(["Sahne", "Basilikum"]);
  });

  it("bleibt bei leerem Bestand ehrlich", () => {
    expect(cookable(["Tomaten", "Sahne"], []).missing).toEqual(["Tomaten", "Sahne"]);
    expect(cookable(["Salz", "Pfeffer"], []).canCook).toBe(true);
  });
});
