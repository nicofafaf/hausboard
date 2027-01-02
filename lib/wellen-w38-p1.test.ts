import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { buildHeartbeatWarnTrend, lockHeartbeatVerlaufEintrag, schreibeLockHeartbeatVerlauf } from "../scripts/lib/lock-heartbeat.mjs";

const kurz = (warnungAnzahl: number, ausreisserStufen: number[], warnungen: string[]) => ({
  zeit: "2027-01-02T18:00:00.000Z",
  ok: true,
  deltaMs: 5000,
  buildHeartbeatWarnungAnzahl: warnungAnzahl,
  buildHeartbeatWarnungen: warnungen,
  buildHeartbeatAusreisserStufen: ausreisserStufen,
  buildHeartbeatLastStufen: [
    { eigeneBurner: 0, mittelDeltaMs: 3500, last: { vorher: 1.2, waehrend: 1.2, nachher: 1.0 } },
    { eigeneBurner: 4, mittelDeltaMs: 9000, last: { vorher: 1.0, waehrend: 1.0, nachher: 2.1 } },
  ],
});

describe("W38 P1: Build-Heartbeat-Warnhistorie und Trend", () => {
  it("schreibt Warnungen, Ausreisser-Stufen und Last je Stufe in den Verlaufseintrag", () => {
    const e = lockHeartbeatVerlaufEintrag(kurz(1, [4], ["Stufe 4: Ausreisser"]));
    expect(e.buildHeartbeatWarnungAnzahl).toBe(1);
    expect(e.buildHeartbeatWarnungen).toEqual(["Stufe 4: Ausreisser"]);
    expect(e.buildHeartbeatAusreisserStufen).toEqual([4]);
    expect(e.buildHeartbeatLast).toHaveLength(2);
    expect(e.buildHeartbeatLast[1]).toMatchObject({ eigeneBurner: 4, mittelDeltaMs: 9000, last: { waehrend: 1.0, nachher: 2.1 } });
  });

  it("trendet Warnungen und Ausreisser-Stufen ueber Wellen", () => {
    const verlauf = [
      lockHeartbeatVerlaufEintrag(kurz(0, [], [])),
      lockHeartbeatVerlaufEintrag(kurz(1, [4], ["Stufe 4: Ausreisser"])),
      lockHeartbeatVerlaufEintrag(kurz(2, [4, 8], ["Stufe 4: Ausreisser", "Stufe 8: Ausreisser"])),
    ];
    const trend = buildHeartbeatWarnTrend(verlauf);
    expect(trend.laeufe).toBe(3);
    expect(trend.warnungAnzahl).toEqual([0, 1, 2]);
    expect(trend.warnungSumme).toBe(3);
    expect(trend.warnungMax).toBe(2);
    expect(trend.warnungTrend.trend).toBe("steigend");
    expect(trend.warnungTrend.aenderungMs).toBe(1);
    expect(trend.warnungenLaeufe).toBe(2);
    expect(trend.ausreisserStufen).toEqual([[], [4], [4, 8]]);
    expect(trend.letzteAusreisserStufen).toEqual([4, 8]);
    expect(trend.letzteWarnungen).toHaveLength(2);
  });

  it("schreibt den Warntrend in die Verlaufsdatei", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w38-p1-test-"));
    try {
      const datei = path.join(tmp, "lock-heartbeat-verlauf.json");
      schreibeLockHeartbeatVerlauf(datei, lockHeartbeatVerlaufEintrag(kurz(0, [], [])));
      const r = schreibeLockHeartbeatVerlauf(datei, lockHeartbeatVerlaufEintrag(kurz(2, [8], ["Stufe 8: Ausreisser"])));
      expect(r.warnTrend.warnungAnzahl).toEqual([0, 2]);
      expect(r.warnTrend.warnungTrend.trend).toBe("steigend");
      expect(r.warnTrend.letzteAusreisserStufen).toEqual([8]);
      const inhalt = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(inhalt.warnTrend.warnungSumme).toBe(2);
      expect(inhalt.laeufe[1].buildHeartbeatWarnungen).toEqual(["Stufe 8: Ausreisser"]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
