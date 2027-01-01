import { describe, expect, it } from "vitest";
import type { ShoppingItemView } from "@/lib/haushalt/shopping";
import { buildTvEinkauf, einkaufKopf, einkaufStempel, einkaufWeitere, TV_EINKAUF_MAX } from "./einkauf";

function item(id: string, name: string, extra: Partial<ShoppingItemView> = {}): ShoppingItemView {
  return { id, name, quantity: null, category: "Vorrat", done: false, ...extra };
}

describe("W5 Einkauf am TV", () => {
  it("zeigt offene Einträge zuerst, dringende oben", () => {
    const view = buildTvEinkauf([
      item("a", "Milch"),
      item("b", "Brot", { priority: true }),
      item("c", "Eier", { done: true }),
    ]);
    expect(view.offen.map((e) => e.id)).toEqual(["b", "a"]);
    expect(view.erledigt.map((e) => e.id)).toEqual(["c"]);
    expect(view.offenAnzahl).toBe(2);
    expect(view.erledigtAnzahl).toBe(1);
    expect(view.weitere).toBe(0);
  });

  it("kappt lange Listen ruhig und zählt den Rest", () => {
    const viele = Array.from({ length: TV_EINKAUF_MAX + 3 }, (_, i) => item(`i${i}`, `Ding ${i}`));
    const view = buildTvEinkauf(viele);
    expect(view.offen).toHaveLength(TV_EINKAUF_MAX);
    expect(view.weitere).toBe(3);
    expect(einkaufWeitere(view.weitere)).toBe("und 3 weitere");
    expect(einkaufWeitere(1)).toBe("und 1 weiterer");
    expect(einkaufWeitere(0)).toBe("");
  });

  it("lässt gelöschte und leere Einträge weg und zeigt Menge", () => {
    const view = buildTvEinkauf([
      item("a", "Milch", { quantity: "2 L" }),
      item("b", "Weg", { deletedAt: "2026-12-22T10:00:00.000Z" }),
      item("c", "   "),
    ]);
    expect(view.offen).toHaveLength(1);
    expect(view.offen[0]).toMatchObject({ name: "Milch", menge: "2 L" });
  });

  it("ändert den Stempel, sobald ein Haken gesetzt wird", () => {
    const vorher = buildTvEinkauf([item("a", "Milch"), item("b", "Brot")]);
    const nachher = buildTvEinkauf([item("a", "Milch", { done: true }), item("b", "Brot")]);
    expect(vorher.stempel).not.toBe(nachher.stempel);
    expect(buildTvEinkauf([item("a", "Milch"), item("b", "Brot")]).stempel).toBe(vorher.stempel);
    expect(einkaufStempel([], [], 0)).toBe("##0");
  });

  it("formt kurze Kopfzeilen", () => {
    expect(einkaufKopf({ offenAnzahl: 0 })).toBe("Alles erledigt");
    expect(einkaufKopf({ offenAnzahl: 1 })).toBe("1 offen");
    expect(einkaufKopf({ offenAnzahl: 4 })).toBe("4 offen");
  });
});
