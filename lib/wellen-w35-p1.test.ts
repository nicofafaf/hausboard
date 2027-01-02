import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { buildHeartbeatAusBeobachtungen, lockHeartbeatTrend, lockHeartbeatVerlaufEintrag } from "../scripts/lib/lock-heartbeat.mjs";

describe("W35 P1: Lock-Heartbeat aus echten Builds", () => {
  it("bildet Mittel und Trend aus mehreren echten Build-Heartbeats", () => {
    const builds = [
      { buildDauerS: 3.2, deltaMs: 3000, heartbeatAnzahl: 3 },
      { buildDauerS: 3.7, deltaMs: 3000, heartbeatAnzahl: 3 },
      { buildDauerS: 4.1, deltaMs: 4000, heartbeatAnzahl: 4 },
    ];
    const aus = buildHeartbeatAusBeobachtungen(builds);
    expect(aus.ok).toBe(true);
    expect(aus.anzahl).toBe(3);
    expect(aus.mittelDeltaMs).toBe(3333);
    expect(aus.trend.trend).toBe("steigend");
    expect(aus.trend.aenderungMs).toBe(1000);
    expect(aus.builds).toHaveLength(3);
    expect(buildHeartbeatAusBeobachtungen([]).ok).toBe(false);
    expect(buildHeartbeatAusBeobachtungen([{ buildDauerS: 1, deltaMs: 0, heartbeatAnzahl: 0 }]).ok).toBe(false);
  });

  it("nimmt Build-Delta in Verlauf und Build-Trend auf", () => {
    const eintrag = lockHeartbeatVerlaufEintrag({
      ok: true,
      deltaMs: 5000,
      buildDeltaMs: 3200,
      buildDauerS: 3.2,
      heartbeatMs: 5000,
      zeit: "2027-01-02T15:00:00.000Z",
    });
    expect(eintrag.buildDeltaMs).toBe(3200);
    const trend = lockHeartbeatTrend(
      [
        { deltaMs: 5000, buildDeltaMs: 3200 },
        { deltaMs: 5000, buildDeltaMs: 3500 },
      ],
      "buildDeltaMs",
    );
    expect(trend.trend).toBe("steigend");
    expect(trend.aenderungMs).toBe(300);
    expect(trend.deltas).toEqual([3200, 3500]);
  });
});
