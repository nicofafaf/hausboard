import { describe, expect, it } from "vitest";
import { aktVonFeld, BLITZ_RING, ringFuer, STANDARD_RING, zaehleFelder } from "./felder";

describe("KOPFGELD Feldringe", () => {
  it("Standardring hat 36 Felder mit den festen Häufigkeiten", () => {
    expect(STANDARD_RING).toHaveLength(36);
    expect(STANDARD_RING[0]).toBe("START");
    expect(STANDARD_RING[35]).toBe("ZIEL");
    expect(zaehleFelder(STANDARD_RING)).toEqual({
      START: 1,
      TRESOR: 10,
      ARENA: 7,
      BANK: 5,
      VERRAT: 5,
      SYNDIKAT: 4,
      GLUECK_PECH: 3,
      ZIEL: 1,
    });
  });

  it("Blitzring hat 20 Felder mit 5 Arena, 4 Bank, 3 Syndikat", () => {
    expect(BLITZ_RING).toHaveLength(20);
    expect(zaehleFelder(BLITZ_RING)).toEqual({
      START: 1,
      TRESOR: 3,
      ARENA: 5,
      BANK: 4,
      VERRAT: 2,
      SYNDIKAT: 3,
      GLUECK_PECH: 1,
      ZIEL: 1,
    });
    expect(ringFuer("blitz")).toHaveLength(20);
  });

  it("Akte wechseln an den geplanten Grenzen", () => {
    expect(aktVonFeld(12, "standard")).toBe(1);
    expect(aktVonFeld(13, "standard")).toBe(2);
    expect(aktVonFeld(26, "standard")).toBe(2);
    expect(aktVonFeld(27, "standard")).toBe(3);
    expect(aktVonFeld(7, "blitz")).toBe(1);
    expect(aktVonFeld(8, "blitz")).toBe(2);
    expect(aktVonFeld(13, "blitz")).toBe(2);
    expect(aktVonFeld(14, "blitz")).toBe(3);
    expect(aktVonFeld(20, "blitz")).toBe(3);
  });

  it("Akt 1 enthält keine Arena, Bank oder Syndikat", () => {
    for (let i = 0; i < 12; i += 1) {
      expect(["ARENA", "BANK", "SYNDIKAT"]).not.toContain(STANDARD_RING[i]);
    }
  });
});
