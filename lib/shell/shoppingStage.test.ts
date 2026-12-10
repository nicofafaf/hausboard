import { describe, expect, it } from "vitest";
import type { ShoppingItemView } from "../haushalt/shopping";
import { shoppingStageCards } from "./shoppingStage";

function item(over: Partial<ShoppingItemView> & { id: string; name: string }): ShoppingItemView {
  return {
    quantity: null,
    category: "Sonstiges",
    done: false,
    createdByName: "Nico",
    createdAt: "2026-12-08T10:00:00.000Z",
    completedAt: null,
    ...over,
  };
}

const ITEMS: ShoppingItemView[] = [
  item({ id: "1", name: "Milch", quantity: "2 l", createdByName: "Nico" }),
  item({ id: "2", name: "Brot", createdByName: "Selina", createdAt: "2026-12-09T10:00:00.000Z" }),
  item({
    id: "3",
    name: "Kaffee",
    createdByName: "Lukas",
    createdAt: "2026-12-10T09:00:00.000Z",
  }),
  item({
    id: "4",
    name: "Haferflocken",
    done: true,
    createdAt: "2026-12-05T09:00:00.000Z",
    completedAt: "2026-12-09T18:00:00.000Z",
  }),
];

describe("Einkaufs-Bühne", () => {
  it("nennt in der Mitte die offene Anzahl und wer eingetragen hat", () => {
    const cards = shoppingStageCards(ITEMS);
    expect(cards[0].title).toBe("Einkaufsliste");
    expect(cards[0].tagline).toBe("3 Dinge offen.");
    expect(cards[0].meta).toBe("von Nico, Selina …");
    expect(cards[0].cta).toBe("Liste öffnen");
  });

  it("zeigt den letzten Eintrag und das zuletzt Abgehakte daneben", () => {
    const cards = shoppingStageCards(ITEMS);
    const last = cards.find((card) => card.id === "shopping-last");
    expect(last?.title).toBe("Kaffee");
    expect(last?.tagline).toBe("Zuletzt dazu");
    expect(last?.meta).toContain("Lukas");
    const done = cards.find((card) => card.id === "shopping-done");
    expect(done?.title).toBe("Haferflocken");
    expect(done?.tagline).toBe("Zuletzt abgehakt");
    expect(done?.meta).toBe("09.12.2026");
  });

  it("zählt nach einem neuen Eintrag sofort neu", () => {
    const before = shoppingStageCards(ITEMS)[0].tagline;
    const after = shoppingStageCards([
      ...ITEMS,
      item({ id: "5", name: "Butter", createdByName: "Nico", createdAt: "2026-12-10T12:00:00.000Z" }),
    ])[0].tagline;
    expect(before).toBe("3 Dinge offen.");
    expect(after).toBe("4 Dinge offen.");
  });

  it("bleibt ohne Dinge ruhig und bietet das Hinzufügen an", () => {
    const cards = shoppingStageCards([]);
    expect(cards[0].tagline).toBe("Noch nichts drauf.");
    expect(cards.map((card) => card.id)).toEqual([
      "shopping-main",
      "shopping-add",
      "shopping-list",
    ]);
    expect(cards[1].href).toBe("/einkauf#shop-name");
  });
});
