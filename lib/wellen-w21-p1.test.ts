import { describe, expect, it } from "vitest";

// W21 P1: Nach Zeitlimit erst Seite neu laden, dann wiederholen.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { evalMitLimit } from "../scripts/lib/eval-limit.mjs";

describe("W21 P1: Neuladen vor dem Wiederholungsversuch", () => {
  it("laedt die Seite nach dem Zeitlimit neu und wird im zweiten Versuch gruen", async () => {
    const ablauf: string[] = [];
    let aufrufe = 0;
    const page = {
      evaluate: async () => {
        aufrufe += 1;
        ablauf.push(`eval${aufrufe}`);
        if (aufrufe === 1) return new Promise(() => {});
        return { ok: true };
      },
      reload: async () => {
        ablauf.push("reload");
      },
    };
    const ergebnis = await evalMitLimit(page, () => 1, undefined, { limitMs: 35, versuche: 2 });
    expect(ergebnis).toEqual({ ok: true });
    expect(ablauf).toEqual(["eval1", "reload", "eval2"]);
  });
});
