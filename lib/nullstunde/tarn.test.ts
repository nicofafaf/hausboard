import { describe, expect, it } from "vitest";
import { applyAction, createRoom, getClientView } from "./engine";
import { parseNullstundeTvAktion } from "./server";
import { NULLSTUNDE_TARN_TEXT, type NullstundeRaum } from "./types";

const T0 = 1_760_000_000_000;
const TV = { art: "tv" as const, tvId: "tv-1" };

function tv(raum: NullstundeRaum, aktion: Parameters<typeof applyAction>[2]) {
  return applyAction(raum, TV, aktion, T0 + 1000, () => 0.42);
}

describe("Nullstunde Tarn-Hinweis in der Lobby", () => {
  it("ist in neuen Räumen standardmäßig an", () => {
    const raum = createRoom("1111", "tv-1", T0);
    expect(raum.settings.tarnHinweis).toBe(true);
    const sicht = getClientView(raum, null, T0);
    expect(sicht.settings.tarnHinweis).toBe(true);
    expect(NULLSTUNDE_TARN_TEXT).toContain("Tarnung");
    expect(NULLSTUNDE_TARN_TEXT).not.toMatch(/[0-9]|:/);
  });

  it("lässt sich in der Lobby aus- und wieder einschalten", () => {
    const raum = createRoom("1111", "tv-1", T0);
    const aus = tv(raum, { type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: false });
    expect(aus.ok).toBe(true);
    expect(aus.raum.settings.tarnHinweis).toBe(false);
    expect(aus.raum.settings.schwierigkeit).toBe("STANDARD");
    expect(aus.raum.settings.edition).toBe("STANDARD");

    const ein = tv(aus.raum, { type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: true });
    expect(ein.ok).toBe(true);
    expect(ein.raum.settings.tarnHinweis).toBe(true);
  });

  it("behält den Schalter, wenn nur Schwierigkeit oder Edition wechseln", () => {
    const raum = createRoom("1111", "tv-1", T0);
    const aus = tv(raum, { type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: false }).raum;
    const anders = tv(aus, { type: "SET_SETTINGS", schwierigkeit: "ESKALATION", edition: "STANDARD" });
    expect(anders.ok).toBe(true);
    expect(anders.raum.settings.schwierigkeit).toBe("ESKALATION");
    expect(anders.raum.settings.tarnHinweis).toBe(false);
  });

  it("geht außerhalb der Lobby nicht", () => {
    const raum = createRoom("1111", "tv-1", T0);
    raum.status = "RUNNING";
    const ergebnis = tv(raum, { type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: false });
    expect(ergebnis.ok).toBe(false);
    expect(ergebnis.raum.settings.tarnHinweis).toBe(true);
  });

  it("übernimmt den Schalter nur als echten Wahrheitswert aus dem Control-Pfad", () => {
    const aktion = parseNullstundeTvAktion({ type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: false });
    expect(aktion).toEqual({ type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: false });
    expect(parseNullstundeTvAktion({ type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: "nein" })).toBeNull();
    const ohne = parseNullstundeTvAktion({ type: "SET_SETTINGS", schwierigkeit: "STANDARD", edition: "STANDARD" });
    expect(ohne && !("tarnHinweis" in ohne)).toBe(true);
  });
});
