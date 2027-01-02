import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { istLadeText, wiederholeReste } from "../scripts/lib/reste-wiederholung.mjs";

describe("W28 P1: Ladebild unter Last von deutschen Resten trennen", () => {
  it("erkennt Ladebild-Texte auch auf TV-Seiten", () => {
    expect(istLadeText("Bild wird geladen")).toBe(true);
    expect(istLadeText("Wird geladen …")).toBe(true);
    expect(istLadeText("Seite lädt")).toBe(true);
    expect(istLadeText("TV-Bühne lädt")).toBe(true);
    expect(istLadeText("Shopping list")).toBe(false);
  });
  it("wiederholt bei Ladebild-Text laenger und akzeptiert danach sauberen Text", async () => {
    let runde = 0;
    const ergebnis = await wiederholeReste({
      messen: async () => {
        runde += 1;
        if (runde < 4) {
          return { text: "Bild wird geladen", treffer: { resteListe: [{ wort: "Wird" }, { wort: "geladen" }] } };
        }
        return { text: "Settings", treffer: { resteListe: [] } };
      },
      neuLaden: async () => undefined,
      maxVersuche: 3,
      maxLadeVersuche: 4,
    });
    expect(ergebnis.versuche).toBe(4);
    expect(ergebnis.treffer.resteListe).toEqual([]);
    expect(ergebnis.wiederholt).toBe(true);
  });
});
