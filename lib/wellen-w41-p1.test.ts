import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BURNER_ZEITLIMIT_P90_FAKTOR, BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR, burnerZeitlimitAusDauern } from "../scripts/lib/burner-limit.mjs";

describe("W41 P1: Zeitlimit-Auto mit P90-Kopplung und Median-Sicherheitsfaktor", () => {
  it("koppelt das Auto-Limit an P90 und hebt es bei steigendem Median an", () => {
    expect(BURNER_ZEITLIMIT_P90_FAKTOR).toBeGreaterThan(2);
    expect(BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR).toBeGreaterThan(1);
    const optionen = { p90Faktor: BURNER_ZEITLIMIT_P90_FAKTOR, medianSicherheitsfaktor: BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR };
    const steigend = burnerZeitlimitAusDauern([100, 101, 102, 103, 104, 105, 106, 107, 108, 109], optionen);
    expect(steigend.p90S).toBe(108.1);
    expect(steigend.medianTrend).toBe("steigend");
    expect(steigend.basisObergrenzeS).toBe(271);
    expect(steigend.sicherheitsFaktor).toBe(BURNER_ZEITLIMIT_SICHERHEITS_FAKTOR);
    expect(steigend.aufschlagS).toBe(68);
    expect(steigend.obergrenzeS).toBe(339);
    expect(steigend.ms).toBe(339000);

    const fallend = burnerZeitlimitAusDauern([120, 110, 100, 90], optionen);
    expect(fallend.medianTrend).toBe("fallend");
    expect(fallend.sicherheitsFaktor).toBe(1);
    expect(fallend.p90S).toBe(117);
    expect(fallend.obergrenzeS).toBe(293);

    const flach = burnerZeitlimitAusDauern([100, 100, 100, 100], optionen);
    expect(flach.medianTrend).toBe("gleich");
    expect(flach.sicherheitsFaktor).toBe(1);
    expect(flach.obergrenzeS).toBe(250);

    // Ohne neue Optionen bleibt das bisherige Verhalten erhalten.
    expect(burnerZeitlimitAusDauern([100, 200])).toMatchObject({ obergrenzeS: 400, ms: 400000 });
  });
});
