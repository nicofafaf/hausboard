import { describe, expect, it } from "vitest";
import {
  momentSchluessel,
  sonntagMomentFaellig,
  wochenzielErreicht,
  wochenzielSatz,
  wochenzielZeilen,
} from "./wochenzielRueckblick";

describe("Wochenziel-Rückblick", () => {
  it("zeigt nur Personen mit gesetztem Ziel und rechnet den Fortschritt", () => {
    const zeilen = wochenzielZeilen(
      [
        { id: "nico", name: "Nico", done: 5 },
        { id: "selina", name: "Selina", done: 3 },
        { id: "lukas", name: "Lukas", done: 2 },
      ],
      { nico: 5, selina: 5, lukas: 0 },
    );
    expect(zeilen.map((z) => z.id)).toEqual(["nico", "selina"]);
    expect(zeilen[0]).toMatchObject({ erreicht: true, prozent: 100, text: "5 von 5", zustand: "Ziel erreicht" });
    expect(zeilen[1]).toMatchObject({ erreicht: false, prozent: 60, text: "3 von 5", zustand: "2 Aufgaben fehlen" });
    expect(wochenzielErreicht(zeilen)).toBe(1);
  });

  it("sagt kurz und ruhig, wer das Ziel erreicht hat", () => {
    const ziele = { a: 2, b: 2, c: 2 };
    const alle = wochenzielZeilen(
      [
        { id: "a", name: "Nico", done: 2 },
        { id: "b", name: "Selina", done: 2 },
      ],
      ziele,
    );
    expect(wochenzielSatz(alle)).toBe("Alle haben ihr Wochenziel erreicht.");
    const einer = wochenzielZeilen(
      [
        { id: "a", name: "Nico", done: 2 },
        { id: "b", name: "Selina", done: 1 },
      ],
      ziele,
    );
    expect(wochenzielSatz(einer)).toBe("Nico hat das Wochenziel erreicht.");
    const zwei = wochenzielZeilen(
      [
        { id: "a", name: "Nico", done: 2 },
        { id: "b", name: "Selina", done: 2 },
        { id: "c", name: "Lukas", done: 0 },
      ],
      ziele,
    );
    expect(wochenzielSatz(zwei)).toBe("Nico und Selina haben ihr Wochenziel erreicht.");
    const keiner = wochenzielZeilen([{ id: "a", name: "Nico", done: 0 }], ziele);
    expect(wochenzielSatz(keiner)).toBe("Diese Woche hat noch niemand das Wochenziel erreicht.");
    expect(wochenzielSatz(wochenzielZeilen([{ id: "a", name: "Nico", done: 1 }], {}))).toBe("Kein Wochenziel gesetzt.");
  });

  it("meldet den Sonntagsmoment nur sonntags ab 17 Uhr", () => {
    expect(sonntagMomentFaellig("2026-12-27", 17)).toBe(true);
    expect(sonntagMomentFaellig("2026-12-27", 16)).toBe(false);
    expect(sonntagMomentFaellig("2026-12-26", 18)).toBe(false);
    expect(sonntagMomentFaellig("2026-12-27", Number.NaN)).toBe(false);
  });

  it("nutzt einen eigenen Schlüssel je Woche", () => {
    expect(momentSchluessel("2026-W52")).toBe("hausboard.wochenzielmoment.2026-W52");
  });
});
