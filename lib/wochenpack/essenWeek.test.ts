import { describe, expect, it } from "vitest";
import { essenWeekView } from "./essenWeek";

const dishes = [
  { id: "r1", name: "Ofengemüse mit Feta", group: "Gemüse", timeMinutes: 35 },
  { id: "r2", name: "Spaghetti Bolognese", group: "Pasta", timeMinutes: 30 },
];

describe("Essen-Wochenblock", () => {
  it("zeigt echte Gerichte, wenn noch kein Pack aktiv ist", () => {
    const view = essenWeekView({
      active: false,
      weekFull: false,
      cardCount: 0,
      recipes: dishes,
      totalRecipes: 2742,
    });
    expect(view.mode).toBe("catalogue");
    expect(view.title).toBe("2742 Gerichte in der Speisekarte.");
    expect(view.dishes.map((dish) => dish.name)).toEqual([
      "Ofengemüse mit Feta",
      "Spaghetti Bolognese",
    ]);
  });

  it("zeigt den Leerzustand nur, wenn wirklich kein Gericht da ist", () => {
    const view = essenWeekView({
      active: false,
      weekFull: false,
      cardCount: 0,
      recipes: [],
      totalRecipes: 0,
    });
    expect(view.mode).toBe("empty");
    expect(view.title).toBe("Noch kein Gericht.");
  });

  it("zählt beim aktiven Pack weiter die aufgedeckten Gerichte", () => {
    expect(
      essenWeekView({
        active: true,
        weekFull: false,
        cardCount: 1,
        recipes: dishes,
        totalRecipes: 2742,
      }),
    ).toMatchObject({ mode: "active", title: "1 von 7 Gerichten." });
    expect(
      essenWeekView({
        active: true,
        weekFull: true,
        cardCount: 7,
        recipes: dishes,
        totalRecipes: 2742,
      }),
    ).toMatchObject({ mode: "active", title: "Die Woche steht." });
  });
});
