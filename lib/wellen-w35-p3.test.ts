import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { offlineResumePlan, teileOfflineRouten } from "../scripts/lib/w9p2-offline.mjs";

const routen = ["/a", "/b", "/c", "/d"];
const gruppen = teileOfflineRouten(routen);
const gruppenStatus = {
  A: { online: { routen: 2, ok: 2 }, offline: { routen: 2, ok: 2 } },
  B: { online: { routen: 2, ok: 2 }, offline: { routen: 2, ok: 0 } },
};
const online = Object.fromEntries(routen.map((r) => [r, { status: 200, len: 100, titel: r, url: r, err: null }]));
const offline = Object.fromEntries(
  routen.map((r) => [
    r,
    { art: "letzter guter Stand", len: 100, breite: "390/390", streifen: true, titel: r, text: "Text", fehler: null, ok: true },
  ]),
);

describe("W35 P3: w9-p2 verschoben fortsetzen", () => {
  it("ueberspringt gruene Gruppen und laesst nur die fehlende Gruppe offen", () => {
    const stand = {
      verschoben: true,
      gruppen: gruppenStatus,
      online: Object.fromEntries(Object.entries(online).filter(([r]) => ["/a", "/b"].includes(r))),
      offline: Object.fromEntries(Object.entries(offline).filter(([r]) => ["/a", "/b"].includes(r))),
    };
    const plan = offlineResumePlan(stand, gruppen);
    expect(plan.aktiv).toBe(true);
    expect(plan.skip).toEqual(["A"]);
    expect(plan.offen).toEqual(["B"]);
  });

  it("startet ohne verschobenen Zwischenstand nicht als Fortsetzung", () => {
    expect(offlineResumePlan(null, gruppen)).toMatchObject({ aktiv: false, skip: [], offen: ["A", "B"] });
    expect(offlineResumePlan({ ...gruppenStatus, verschoben: false }, gruppen).aktiv).toBe(false);
  });

  it("ueberspringt eine Gruppe nur, wenn ihre Routendaten wirklich gespeichert sind", () => {
    const stand = { verschoben: true, gruppen: gruppenStatus, online, offline: {} };
    const plan = offlineResumePlan(stand, gruppen);
    expect(plan.aktiv).toBe(true);
    expect(plan.skip).toEqual([]);
    expect(plan.offen).toEqual(["A", "B"]);
  });
});
