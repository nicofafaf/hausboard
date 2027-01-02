import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { wiederholeLastfall, fokusFehlt } from "../scripts/lib/lastwiederholung.mjs";

describe("W25 P3: Wiederholung fuer Last-Fehlerstellen", () => {
  it("wiederholt einen einmaligen Fokus-Fehlversuch", async () => {
    let n = 0;
    const r = await wiederholeLastfall({
      versuche: 2,
      messen: async () => {
        n += 1;
        return n === 1 ? { stops: [{ label: "(body)" }] } : { stops: [{ label: "Start" }, { label: "Mehr" }] };
      },
      wiederholen: async () => undefined,
      fehlt: (x: { stops: unknown }) => fokusFehlt(x.stops),
    });
    expect(r.versuche).toBe(2);
    expect(fokusFehlt(r.ergebnis.stops)).toBe(false);
  });
  it("laesst einen dauerhaften Fokus-Fehler rot", async () => {
    const r = await wiederholeLastfall({
      versuche: 2,
      messen: async () => ({ stops: [{ label: "(body)" }] }),
      wiederholen: async () => undefined,
      fehlt: (x: { stops: unknown }) => fokusFehlt(x.stops),
    });
    expect(r.versuche).toBe(2);
    expect(fokusFehlt(r.ergebnis.stops)).toBe(true);
  });
  it("erkennt ungueltige Fokuslisten", () => {
    expect(fokusFehlt([])).toBe(true);
    expect(fokusFehlt(null)).toBe(true);
    expect(fokusFehlt([{ label: "Start" }])).toBe(true);
    expect(fokusFehlt([{ label: "Start" }, { label: "Mehr" }])).toBe(false);
  });
});
