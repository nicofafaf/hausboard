import { describe, expect, it } from "vitest";
import {
  AUFTRITT_AUSBLEND_MS,
  AUFTRITT_GRENZE_MS,
  AUFTRITT_MAX_MS,
  auftrittErlaubt,
  auftrittPhase,
  auftrittSatz,
} from "./auftritt";

describe("W6 P7 Auftritt", () => {
  it("dauert insgesamt unter 1,5 Sekunden", () => {
    expect(AUFTRITT_MAX_MS).toBeLessThan(1500);
    expect(AUFTRITT_GRENZE_MS).toBeLessThanOrEqual(1500);
    expect(AUFTRITT_AUSBLEND_MS).toBeGreaterThan(0);
  });

  it("läuft nicht bei reduzierter Bewegung, auf dem Rechner oder wenn schon gesehen", () => {
    expect(auftrittErlaubt(false, false, false)).toBe(true);
    expect(auftrittErlaubt(true, false, false)).toBe(false);
    expect(auftrittErlaubt(false, true, false)).toBe(false);
    expect(auftrittErlaubt(false, false, true)).toBe(false);
  });

  it("wechselt ruhig von sichtbar über blenden zu aus", () => {
    expect(auftrittPhase(0)).toBe("sichtbar");
    expect(auftrittPhase(AUFTRITT_MAX_MS - 1)).toBe("sichtbar");
    expect(auftrittPhase(AUFTRITT_MAX_MS)).toBe("blendet");
    expect(auftrittPhase(AUFTRITT_GRENZE_MS)).toBe("aus");
    expect(auftrittPhase(-5)).toBe("aus");
  });

  it("nennt einen kurzen Satz mit oder ohne Namen", () => {
    expect(auftrittSatz()).toBe("Alles bereit.");
    expect(auftrittSatz("  ")).toBe("Alles bereit.");
    expect(auftrittSatz("Nico")).toBe("Alles bereit, Nico.");
  });
});
