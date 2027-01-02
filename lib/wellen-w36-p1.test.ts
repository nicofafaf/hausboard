import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BUILD_HEARTBEAT_LAST_STUFEN, buildHeartbeatLastAuswertung } from "../scripts/lib/lock-heartbeat.mjs";

describe("W36 P1: Build-Heartbeat unter Laststufen", () => {
  it("misst 0/4/8 eigene Burner und weist Toleranzfenster und Abweichung je Stufe aus", () => {
    expect(BUILD_HEARTBEAT_LAST_STUFEN).toEqual([0, 4, 8]);
    const aus = buildHeartbeatLastAuswertung([
      {
        eigeneBurner: 0,
        builds: [
          { buildDauerS: 3.1, deltaMs: 2700, heartbeatAnzahl: 10, ok: true },
          { buildDauerS: 3.2, deltaMs: 2800, heartbeatAnzahl: 11, ok: true },
        ],
      },
      {
        eigeneBurner: 4,
        builds: [
          { buildDauerS: 3.3, deltaMs: 2900, heartbeatAnzahl: 11, ok: true },
          { buildDauerS: 3.5, deltaMs: 3100, heartbeatAnzahl: 12, ok: true },
        ],
      },
      {
        eigeneBurner: 8,
        builds: [
          { buildDauerS: 3.8, deltaMs: 3300, heartbeatAnzahl: 13, ok: true },
          { buildDauerS: 3.9, deltaMs: 3400, heartbeatAnzahl: 13, ok: true },
        ],
      },
    ]);
    expect(aus.ok).toBe(true);
    expect(aus.anzahl).toBe(3);
    expect(aus.buildsGesamt).toBe(6);
    expect(aus.toleranzfenster).toEqual({ untenMs: 2700, obenMs: 3400, mittelMs: 3033, spanneMs: 700 });
    expect(aus.stufen[0]).toMatchObject({
      eigeneBurner: 0,
      mittelDeltaMs: 2750,
      minDeltaMs: 2700,
      maxDeltaMs: 2800,
      spanneMs: 100,
      toleranz: { minMs: 2700, maxMs: 2800, mittelMs: 2750, spanneMs: 100 },
      abweichung: { mittelMs: 0, minMs: 0, maxMs: 0, prozent: 0 },
    });
    expect(aus.stufen[1]).toMatchObject({
      eigeneBurner: 4,
      mittelDeltaMs: 3000,
      minDeltaMs: 2900,
      maxDeltaMs: 3100,
      spanneMs: 200,
      abweichung: { mittelMs: 250, minMs: 200, maxMs: 300, prozent: 9.1 },
    });
    expect(aus.stufen[2]).toMatchObject({
      eigeneBurner: 8,
      mittelDeltaMs: 3350,
      minDeltaMs: 3300,
      maxDeltaMs: 3400,
      spanneMs: 100,
      abweichung: { mittelMs: 600, minMs: 600, maxMs: 600, prozent: 21.8 },
    });
    expect(aus.abweichungJeStufe.map((x: { eigeneBurner: number }) => x.eigeneBurner)).toEqual([0, 4, 8]);
  });

  it("ist nur mit Stufe 0 und vollstaendigen Builds je Stufe gruen", () => {
    expect(buildHeartbeatLastAuswertung([]).ok).toBe(false);
    expect(
      buildHeartbeatLastAuswertung([
        { eigeneBurner: 0, builds: [{ buildDauerS: 3, deltaMs: 2800, heartbeatAnzahl: 10, ok: true }, { buildDauerS: 3, deltaMs: 2900, heartbeatAnzahl: 10, ok: true }] },
        { eigeneBurner: 4, builds: [{ buildDauerS: 3, deltaMs: 0, heartbeatAnzahl: 0, ok: false }, { buildDauerS: 3, deltaMs: 3000, heartbeatAnzahl: 10, ok: true }] },
      ]).ok,
    ).toBe(false);
    expect(
      buildHeartbeatLastAuswertung([
        { eigeneBurner: 4, builds: [{ buildDauerS: 3, deltaMs: 3000, heartbeatAnzahl: 10, ok: true }, { buildDauerS: 3, deltaMs: 3100, heartbeatAnzahl: 10, ok: true }] },
        { eigeneBurner: 8, builds: [{ buildDauerS: 3, deltaMs: 3300, heartbeatAnzahl: 10, ok: true }, { buildDauerS: 3, deltaMs: 3400, heartbeatAnzahl: 10, ok: true }] },
      ]).ok,
    ).toBe(false);
  });
});
