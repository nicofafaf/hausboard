import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { wiederholeReste, istLadeText } from "../scripts/lib/reste-wiederholung.mjs";

describe("W24 P1: English-Reste gegen fluechtige Lade-Texte", () => {
  it("wiederholt einmal bei Lade-Text und wird danach gruen", async () => {
    let aufrufe = 0;
    const ergebnis = await wiederholeReste({
      messen: async () => {
        aufrufe += 1;
        return aufrufe === 1
          ? { text: "Wird geladen", treffer: { resteListe: [{ wort: "Wird" }] } }
          : { text: "Shopping list", treffer: { resteListe: [] } };
      },
      neuLaden: async () => undefined,
    });
    expect(ergebnis.treffer.resteListe).toEqual([]);
    expect(ergebnis.versuche).toBe(2);
    expect(ergebnis.wiederholt).toBe(true);
  });

  it("laesst einen echten deutschen Rest rot, auch nach Wiederholungen", async () => {
    let aufrufe = 0;
    const ergebnis = await wiederholeReste({
      messen: async () => {
        aufrufe += 1;
        return { text: "Einstellungen", treffer: { resteListe: [{ wort: "Einstellungen" }] } };
      },
      neuLaden: async () => undefined,
    });
    expect(ergebnis.treffer.resteListe).toHaveLength(1);
    expect(ergebnis.versuche).toBe(3);
    expect(aufrufe).toBe(3);
  });

  it("erkennt Lade-Texte", () => {
    expect(istLadeText("Wird geladen")).toBe(true);
    expect(istLadeText("Loading…")).toBe(true);
    expect(istLadeText("Shopping list")).toBe(false);
  });
});
