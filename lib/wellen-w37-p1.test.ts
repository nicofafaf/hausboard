import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BUILD_HEARTBEAT_AUSREISSER_SCHWELLE_PROZENT, BUILD_HEARTBEAT_EINZEL_ANZAHL, BUILD_HEARTBEAT_STANDARD_ANZAHL, buildHeartbeatLastAuswertung, lockHeartbeatKurz } from "../scripts/lib/lock-heartbeat.mjs";

const build = (deltaMs: number, buildNr: number) => ({ buildNr, buildDauerS: 3, deltaMs, heartbeatAnzahl: 10, ok: true });

describe("W37 P1: Toleranzfenster automatisch bewerten", () => {
  it("dokumentiert 2 Builds im Standard und 3 in der Einzelmessung", () => {
    expect(BUILD_HEARTBEAT_STANDARD_ANZAHL).toBe(2);
    expect(BUILD_HEARTBEAT_EINZEL_ANZAHL).toBe(3);
    expect(BUILD_HEARTBEAT_AUSREISSER_SCHWELLE_PROZENT).toBe(30);
  });

  it("warnt bei einem Ausreisser je Stufe, ohne die Stufe rot zu machen", () => {
    const aus = buildHeartbeatLastAuswertung([
      { eigeneBurner: 0, builds: [build(3032, 1), build(3037, 2), build(3035, 3)] },
      { eigeneBurner: 4, builds: [build(7594, 4), build(9593, 5), build(14000, 6)] },
      { eigeneBurner: 8, builds: [build(10614, 7), build(24336, 8), build(19361, 9)] },
    ]);
    expect(aus.ok).toBe(true);
    expect(aus.warnungAnzahl).toBe(2);
    expect(aus.ausreisserStufen).toEqual([4, 8]);
    expect(aus.stufen[0].warnung).toBeNull();
    expect(aus.stufen[1].ausreisser).toEqual([{ buildNr: 6, deltaMs: 14000, abweichungProzent: 34.7 }]);
    expect(aus.stufen[2].ausreisser.map((x: { buildNr: number }) => x.buildNr)).toEqual([7, 8]);
    expect(aus.stufen[2].warnung).toContain("Stufe 8");
    expect(aus.stufen[2].warnung).toContain("Ausreisser");
    expect(aus.warnungen).toHaveLength(2);
  });

  it("meldet keine Warnung bei engem Toleranzfenster", () => {
    const aus = buildHeartbeatLastAuswertung([
      { eigeneBurner: 0, builds: [build(3032, 1), build(3037, 2)] },
      { eigeneBurner: 4, builds: [build(7057, 3), build(8087, 4)] },
      { eigeneBurner: 8, builds: [build(13889, 5), build(15653, 6)] },
    ]);
    expect(aus.ok).toBe(true);
    expect(aus.warnungAnzahl).toBe(0);
    expect(aus.ausreisserStufen).toEqual([]);
    expect(aus.stufen.every((s: { warnung: string | null }) => s.warnung === null)).toBe(true);
  });

  it("nimmt die Warnung in die Kurzfassung auf", () => {
    const kurz = lockHeartbeatKurz({
      ok: true,
      buildHeartbeat: { ok: true, anzahl: 2, builds: [{ deltaMs: 3037 }], mittelDeltaMs: 3035 },
      buildHeartbeatLast: { ok: true, warnungAnzahl: 1, warnungen: ["Stufe 8: Ausreisser"], ausreisserStufen: [8] },
    });
    expect(kurz.buildHeartbeatLastOk).toBe(true);
    expect(kurz.buildHeartbeatWarnungAnzahl).toBe(1);
    expect(kurz.buildHeartbeatWarnungen).toEqual(["Stufe 8: Ausreisser"]);
    expect(kurz.buildHeartbeatAusreisserStufen).toEqual([8]);
  });
});
