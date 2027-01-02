import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { lockHeartbeatKurz } from "../scripts/lib/lock-heartbeat.mjs";

describe("W33 P3: Lock-Heartbeat im Wellenbericht", () => {
  it("fasst Delta und Schutzeigenschaften fuer lockHeartbeat zusammen", () => {
    const kurz = lockHeartbeatKurz({
      ok: true,
      build: { dauerS: 3.29, ownerBeobachtet: { pid: 1071, pidIstKind: true } },
      heartbeat: { pid: 4242, vorher: 1000000, nachher: 1005000, deltaMs: 5000, eigenOk: true, fremdOk: false, fremdUnveraendert: true },
      aufraeumen: { frischStale: false, altStale: true },
    });
    expect(kurz.ok).toBe(true);
    expect(kurz.deltaMs).toBe(5000);
    expect(kurz.heartbeatMs).toBe(5000);
    expect(kurz.ownerPid).toBe(4242);
    expect(kurz.eigenOk).toBe(true);
    expect(kurz.fremdOk).toBe(false);
    expect(kurz.fremdUnveraendert).toBe(true);
    expect(kurz.frischStale).toBe(false);
    expect(kurz.altStale).toBe(true);
  });
  it("meldet eine fehlgeschlagene Messung als rot ohne Delta", () => {
    const kurz = lockHeartbeatKurz({ ok: false, heartbeat: null });
    expect(kurz.ok).toBe(false);
    expect(kurz.deltaMs).toBeNull();
  });
});
