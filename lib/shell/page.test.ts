import { describe, expect, it } from "vitest";
import {
  AREA_SECTIONS,
  CARD_MAX,
  CARD_MIN,
  buildAreaPage,
  cardIndex,
  cardIndexFromDrag,
  cardIndexFromKey,
  cardLabel,
  type AreaCard,
} from "./page";

const card = (id: string, overrides: Partial<AreaCard> = {}): AreaCard => ({
  id,
  title: id,
  value: "3",
  unit: "offen",
  href: `/${id}`,
  ...overrides,
});

const content = {
  title: "Haushalt",
  sentence: "Aufgaben, Räume und der Wochenplan.",
  cards: [card("a"), card("b"), card("c")],
  action: { label: "Erledigt", taskId: "t1" },
};

describe("Bereichshülle", () => {
  it("hat vier Abschnitte in fester Reihenfolge", () => {
    const page = buildAreaPage(content);
    expect(page.sections).toEqual(["kopf", "buehne", "reihe", "fuss"]);
    expect(page.sections).toEqual([...AREA_SECTIONS]);
    expect(page.sections[0]).toBe("kopf");
    expect(page.sections[3]).toBe("fuss");
  });

  it("nimmt drei bis acht Karten", () => {
    expect(CARD_MIN).toBe(3);
    expect(CARD_MAX).toBe(8);
    expect(() => buildAreaPage({ ...content, cards: [card("a"), card("b")] })).toThrow();
    expect(() =>
      buildAreaPage({
        ...content,
        cards: [card("a"), card("b"), card("c"), card("d"), card("e"), card("f"), card("g"), card("h"), card("i")],
      }),
    ).toThrow();
    expect(
      buildAreaPage({
        ...content,
        cards: [card("a"), card("b"), card("c"), card("d"), card("e"), card("f")],
      }).cards,
    ).toHaveLength(6);
  });

  it("verlangt genau eine Hauptaktion", () => {
    expect(buildAreaPage(content).action.taskId).toBe("t1");
    expect(() =>
      buildAreaPage({ ...content, action: { label: "Erledigt" } }),
    ).toThrow();
    expect(() => buildAreaPage({ ...content, action: { label: "  " } })).toThrow();
  });

  it("gibt keiner Karte ein Ziel ohne Adresse", () => {
    expect(() => buildAreaPage({ ...content, cards: [card("a", { href: "woche" }), card("b"), card("c")] })).toThrow();
    expect(() => buildAreaPage({ ...content, cards: [card("a", { unit: "" }), card("b"), card("c")] })).toThrow();
  });

  it("zeigt Zahl und Einheit zusammen", () => {
    expect(cardLabel({ ...card("a"), value: "12", unit: "offen" })).toBe("12 offen");
    expect(cardLabel({ ...card("a"), value: "−", unit: "keine Termine" })).toBe("− keine Termine");
  });

  it("kennt keinen Bereich", () => {
    const page = buildAreaPage({ ...content, title: "Müll" });
    expect(page.title).toBe("Müll");
    expect(page.backHref).toBe("/");
    expect(Object.keys(page).sort()).toEqual([
      "action",
      "backHref",
      "backLabel",
      "cards",
      "sections",
      "sentence",
      "title",
    ]);
  });
});

describe("Kartenreihe", () => {
  it("geht mit Tastatur und Wisch denselben Weg", () => {
    expect(cardIndexFromKey(1, "ArrowRight", 5)).toBe(cardIndexFromDrag(1, -400, 1920, 5));
    expect(cardIndexFromKey(3, "ArrowLeft", 5)).toBe(cardIndexFromDrag(3, 400, 1920, 5));
    expect(cardIndexFromKey(1, "Enter", 5)).toBe(1);
  });

  it("springt pro Wisch nur eine Karte", () => {
    expect(cardIndexFromDrag(0, -5000, 1920, 5)).toBe(1);
    expect(cardIndexFromDrag(4, 5000, 1920, 5)).toBe(3);
    expect(cardIndexFromDrag(2, -20, 1920, 5)).toBe(2);
  });

  it("bleibt an den Enden stehen", () => {
    expect(cardIndex(0, -1, 5)).toBe(0);
    expect(cardIndex(4, 1, 5)).toBe(4);
    expect(cardIndex(0, 1, 0)).toBe(0);
  });

  it("zeigt eine ganze Karte pro Schritt", () => {
    let index = 0;
    for (let step = 0; step < 4; step += 1) index = cardIndexFromKey(index, "ArrowRight", 5);
    expect(index).toBe(4);
  });
});
