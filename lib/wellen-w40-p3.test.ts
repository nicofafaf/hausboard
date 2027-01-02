import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BILDCACHE_ARCHIV_STAGNATION_TAGE, bildcacheArchivWarnungen } from "../scripts/lib/bildcache-kurz.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { wrapperLaufUrteil } from "../scripts/lib/burner-start.mjs";

describe("W40 P3: Warnung bei Jahreswechsel oder stagnierender Bildcache-Auslagerung", () => {
  it("meldet Jahreswechsel und Stagnation mit klaren Gruenden", () => {
    expect(BILDCACHE_ARCHIV_STAGNATION_TAGE).toBeGreaterThan(0);
    const wechsel = bildcacheArchivWarnungen(
      [{ jahr: 2026, anzahl: 3, letzteAuslagerung: "2026-12-20T12:00:00.000Z" }],
      { jetztMs: Date.parse("2027-01-02T12:00:00.000Z") },
    );
    expect(wechsel.ok).toBe(false);
    expect(wechsel.warnungen).toHaveLength(1);
    expect(wechsel.warnungen[0]).toContain("Jahreswechsel");
    expect(wechsel.warnungen[0]).toContain("2026");
    expect(wechsel.warnungen[0]).toContain("2027");

    const alt = bildcacheArchivWarnungen(
      [{ jahr: 2026, anzahl: 2, letzteAuslagerung: "2026-01-01T00:00:00.000Z" }],
      { jetztMs: Date.parse("2026-03-15T12:00:00.000Z") },
    );
    expect(alt.ok).toBe(false);
    expect(alt.warnungen.join(" ")).toContain("Stagnation");
    expect(alt.warnungen.join(" ")).toContain(String(BILDCACHE_ARCHIV_STAGNATION_TAGE));

    const frisch = bildcacheArchivWarnungen(
      [{ jahr: 2027, anzahl: 1, letzteAuslagerung: "2027-01-02T12:00:00.000Z" }],
      { jetztMs: Date.parse("2027-01-02T12:00:00.000Z") },
    );
    expect(frisch).toEqual({ ok: true, warnungen: [] });
  });

  it("macht Archivwarnungen zu einem roten Wrapper-Grund", () => {
    const u = wrapperLaufUrteil(
      { rot: 0, ergebnisse: [], bildcacheArchivWarnungen: ["Jahreswechsel: Jahresarchiv 2026 fehlt fuer 2027"] },
      { status: 0 },
    );
    expect(u.erfolg).toBe(false);
    expect(u.roteGruende).toEqual([
      expect.objectContaining({
        name: "Bildcache-Archiv-Rotation",
        grund: expect.stringContaining("Jahreswechsel"),
      }),
    ]);
    const sauber = wrapperLaufUrteil({ rot: 0, ergebnisse: [], bildcacheArchivWarnungen: [] }, { status: 0 });
    expect(sauber.erfolg).toBe(true);
    expect(sauber.roteGruende).toEqual([]);
  });
});
