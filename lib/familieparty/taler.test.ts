import { describe, expect, it } from "vitest";
import { PARTY_TALER_CAP, partyTalerAmount } from "./taler";

describe("Partie-Taler", () => {
  it("gutschreibt den verdienten Betrag unter dem Wochenlimit", () => {
    expect(partyTalerAmount(30, 0)).toBe(30);
    expect(partyTalerAmount(30, 60)).toBe(30);
  });

  it("kappt bei 100 Talern pro Person und Woche", () => {
    expect(partyTalerAmount(80, 30)).toBe(70);
    expect(partyTalerAmount(80, 100)).toBe(0);
    expect(partyTalerAmount(150, 20)).toBe(PARTY_TALER_CAP - 20);
  });

  it("gibt bei null oder negativen Werten nichts", () => {
    expect(partyTalerAmount(0, 0)).toBe(0);
    expect(partyTalerAmount(-5, 0)).toBe(0);
    expect(partyTalerAmount(Number.NaN, 0)).toBe(0);
  });

  it("lässt ein eigenes Limit zu", () => {
    expect(partyTalerAmount(30, 0, 20)).toBe(20);
  });
});
