import { describe, expect, it } from "vitest";

// W20 P5: W19-Felder in startzeiten.json.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { pruefeStartzeiten } from "../scripts/lib/startzeiten-regeln.mjs";

describe("W20 P5: W19-Felder in startzeiten.json", () => {
  it("verlangt lastEigen, lastFremd und lastArt", () => {
    const eintrag = { mittelMs: 5000, mittelMsNormiert: 300, letzterMs: 4800, normiertMs: 300, last: 16, lastVorher: 16, lastNachher: 16, laeufe: 5 };
    expect(pruefeStartzeiten({ eintraege: { "w5-p1": eintrag } }).ok).toBe(false);
    expect(
      pruefeStartzeiten({ eintraege: { "w5-p1": { ...eintrag, lastEigen: 4, lastFremd: 12, lastArt: "gemischt" } } }).ok,
    ).toBe(true);
    expect(
      pruefeStartzeiten({ eintraege: { "w5-p1": { ...eintrag, lastEigen: 4, lastFremd: 0, lastArt: "falsch" } } }).ok,
    ).toBe(false);
  });
});
