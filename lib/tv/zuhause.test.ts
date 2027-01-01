import { describe, expect, it } from "vitest";
import { ZUHAUSE_FENSTER_MS, anwesendeIds } from "./zuhause";

const now = 1_800_000_000_000;

describe("W4 Wer ist zuhause", () => {
  it("zählt nur frische Sitzungen mit Person", () => {
    expect(
      anwesendeIds(
        [
          { personId: "nico", lastUsedAt: now - 60_000 },
          { personId: "selina", lastUsedAt: now - ZUHAUSE_FENSTER_MS - 1 },
          { personId: null, lastUsedAt: now - 1000 },
        ],
        now,
      ),
    ).toEqual(["nico"]);
  });

  it("nennt jede Person einmal", () => {
    expect(
      anwesendeIds(
        [
          { personId: "nico", lastUsedAt: now - 5000 },
          { personId: "nico", lastUsedAt: now - 1000 },
          { personId: "lukas", lastUsedAt: new Date(now - 2000) },
        ],
        now,
      ),
    ).toEqual(["nico", "lukas"]);
  });

  it("ignoriert Zeitstempel in der Zukunft", () => {
    expect(anwesendeIds([{ personId: "nico", lastUsedAt: now + 60_000 }], now)).toEqual([]);
  });
});
