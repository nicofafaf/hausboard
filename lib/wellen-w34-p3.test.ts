import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { lockHeartbeatTrend, lockHeartbeatVerlaufEintrag, pruefeAbgelaufenenLock, schreibeLockHeartbeatVerlauf } from "../scripts/lib/lock-heartbeat.mjs";

describe("W34 P3: Lock-Heartbeat ueber mehrere Laeufe", () => {
  it("berechnet Delta-Trend und Verlauf", () => {
    expect(lockHeartbeatTrend([]).trend).toBe("zu-wenig-daten");
    expect(lockHeartbeatTrend([{ deltaMs: 5000 }]).aenderungMs).toBeNull();
    const steigend = lockHeartbeatTrend([{ deltaMs: 5000 }, { deltaMs: 5000 }, { deltaMs: 5200 }]);
    expect(steigend).toMatchObject({ trend: "steigend", aenderungMs: 200 });
    expect(steigend.deltas).toEqual([5000, 5000, 5200]);
    expect(lockHeartbeatTrend([{ deltaMs: 5000 }, { deltaMs: 4800 }]).trend).toBe("fallend");
    expect(lockHeartbeatTrend([{ deltaMs: 5000 }, { deltaMs: 5000 }]).trend).toBe("gleich");
  });

  it("haengt Laeufe an das Verlaufsprotokoll an und liefert den Trend", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w34-p3-test-"));
    try {
      const datei = path.join(tmp, "lock-heartbeat-verlauf.json");
      const eintrag = lockHeartbeatVerlaufEintrag({ ok: true, deltaMs: 5000, buildDauerS: 4.2, heartbeatMs: 5000, zeit: "2027-01-02T14:00:00.000Z" });
      expect(eintrag).toMatchObject({ zeit: "2027-01-02T14:00:00.000Z", ok: true, deltaMs: 5000, buildDauerS: 4.2 });
      const a = schreibeLockHeartbeatVerlauf(datei, eintrag, 2);
      expect(a.laeufe).toBe(1);
      expect(a.trend.trend).toBe("zu-wenig-daten");
      schreibeLockHeartbeatVerlauf(datei, { ...eintrag, zeit: "b", deltaMs: 5000 }, 2);
      const c = schreibeLockHeartbeatVerlauf(datei, { ...eintrag, zeit: "c", deltaMs: 5100 }, 2);
      expect(c.verlauf.map((l: { zeit: string }) => l.zeit)).toEqual(["b", "c"]);
      expect(c.trend).toMatchObject({ trend: "steigend", aenderungMs: 100 });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("prueft einen echt abgelaufenen Lock: Erneuerung greift, alter Lock bleibt nicht haengen", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w34-p3-lock-"));
    try {
      const ergebnis = pruefeAbgelaufenenLock({ testDir: tmp, jetzt: 1_700_000_000_000 });
      expect(ergebnis.ok).toBe(true);
      expect(ergebnis.altStale).toBe(true);
      expect(ergebnis.erneuert).toBe(true);
      expect(ergebnis.nachErneuerungStale).toBe(false);
      expect(ergebnis.entfernt).toContain("hausboard-tv-db-template-abgelaufen.lock");
      expect(ergebnis.altNochDa).toBe(false);
      expect(ergebnis.neuStale).toBe(false);
      expect(ergebnis.neuNochDa).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
