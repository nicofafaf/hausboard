import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { ladeTeilFortschritt, resumeTeilText, teilFortschrittEintrag } from "../scripts/lib/w9p2-offline.mjs";

const aus = {
  ok: 6,
  rot: 0,
  results: [{ name: "a", ok: true }],
  details: { budgetMs: 120000, phasen: { update: 10.2 } },
  verschoben: false,
};

describe("W37 P3: Resume-Zwischenstaende fuer alle drei Teile", () => {
  it("speichert gruene Teil-Ergebnisse als Fortschritt und lehnt verschobene oder rote ab", () => {
    const e = teilFortschrittEintrag("update", aus, 12.34);
    expect(e).toMatchObject({ teil: "update", ok: true, dauerS: 12.34, ergebnisse: 1, gruen: 6, rot: 0, budgetMs: 120000 });
    expect(e.results).toHaveLength(1);
    expect(e.details.phasen.update).toBe(10.2);
    expect(teilFortschrittEintrag("offline", { ...aus, verschoben: true }, 12.34)).toBeNull();
    expect(teilFortschrittEintrag("reconnect", { ...aus, rot: 1 }, 12.34)).toBeNull();
    expect(teilFortschrittEintrag("update", { ...aus, ok: 0 }, 12.34)).toBeNull();
  });

  it("liest nur gueltige gruene Teile aus dem Fortschritt", () => {
    const e = teilFortschrittEintrag("update", aus, 12.34);
    const stand = { teile: { update: e, reconnect: { ...e, teil: "reconnect", ok: false } } };
    expect(ladeTeilFortschritt(stand, "update")).toBe(e);
    expect(ladeTeilFortschritt(stand, "offline")).toBeNull();
    expect(ladeTeilFortschritt(stand, "reconnect")).toBeNull();
    expect(resumeTeilText("update", e, "Update-Banner")).toBe("Fortsetzen Update-Banner: aus Zwischenstand uebernommen (1 Ergebnisse, 12.34 s).");
  });
});
