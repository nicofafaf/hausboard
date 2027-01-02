import { describe, expect, it } from "vitest";

// W20 P1: Zeitlimit je page.evaluate.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { evalMitLimit } from "../scripts/lib/eval-limit.mjs";

describe("W20 P1: hartes Zeitlimit je page.evaluate", () => {
  it("bricht einen haengenden Schritt nach dem Limit ab und wird im Wiederholungsversuch gruen", async () => {
    let aufrufe = 0;
    const page = {
      evaluate: async () => {
        aufrufe += 1;
        if (aufrufe === 1) return new Promise(() => {});
        return { ok: true };
      },
    };
    const start = Date.now();
    const ergebnis = await evalMitLimit(page, () => 1, undefined, { limitMs: 40, versuche: 2 });
    const dauer = Date.now() - start;
    expect(ergebnis).toEqual({ ok: true });
    expect(aufrufe).toBe(2);
    expect(dauer).toBeGreaterThanOrEqual(35);
    expect(dauer).toBeLessThan(1000);
  });
  it("meldet nach zwei haengenden Versuchen einen Fehler nach dem Limit", async () => {
    let aufrufe = 0;
    const page = { evaluate: () => { aufrufe += 1; return new Promise(() => {}); } };
    const start = Date.now();
    await expect(evalMitLimit(page, () => 1, undefined, { limitMs: 30, versuche: 2 })).rejects.toThrow(/Zeitlimit/);
    expect(aufrufe).toBe(2);
    expect(Date.now() - start).toBeGreaterThanOrEqual(50);
  });
  it("wiederholt einen schnellen Erfolg nicht", async () => {
    let aufrufe = 0;
    const page = { evaluate: async () => { aufrufe += 1; return 7; } };
    expect(await evalMitLimit(page, () => 1, undefined, { limitMs: 50, versuche: 2 })).toBe(7);
    expect(aufrufe).toBe(1);
  });
});

