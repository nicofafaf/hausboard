import { describe, expect, it } from "vitest";
import { LOESCH_WORT, bestaetigungPasst, darfKontoLoeschen, geloeschtePersonDaten } from "./konto";
import { DEMO_AUFGABEN, DEMO_EINKAUF, DEMO_PERSONEN, demoFortschritt, demoText } from "./demo";

describe("Kontolöschung", () => {
  it("verlangt LÖSCHEN als Bestätigung, auch mit Umschrift", () => {
    expect(LOESCH_WORT).toBe("LÖSCHEN");
    expect(bestaetigungPasst("LÖSCHEN")).toBe(true);
    expect(bestaetigungPasst("  löschen ")).toBe(true);
    expect(bestaetigungPasst("LOESCHEN")).toBe(true);
    expect(bestaetigungPasst("loeschen")).toBe(true);
    expect(bestaetigungPasst("nein")).toBe(false);
    expect(bestaetigungPasst("")).toBe(false);
    expect(bestaetigungPasst(null)).toBe(false);
  });

  it("die letzte aktive Admin-Person bleibt geschützt", () => {
    expect(darfKontoLoeschen("ADMIN", 0)).toBe(false);
    expect(darfKontoLoeschen("ADMIN", 1)).toBe(true);
    expect(darfKontoLoeschen("FAMILY", 0)).toBe(true);
    expect(darfKontoLoeschen("FAMILY", 2)).toBe(true);
  });

  it("gelöschte Person ist inaktiv, ohne Code und Foto", () => {
    const daten = geloeschtePersonDaten(new Date("2027-01-02T10:00:00Z"));
    expect(daten.name).toBe("Ehemalig");
    expect(daten.active).toBe(false);
    expect(daten.photo).toBeNull();
    expect(daten.codeHash).toBeNull();
    expect(daten.deletedAt).toBeInstanceOf(Date);
  });
});

describe("Demo-Daten", () => {
  it("rein statisch: Personen, Aufgaben, Einkauf", () => {
    expect(DEMO_PERSONEN).toHaveLength(3);
    expect(DEMO_AUFGABEN.length).toBeGreaterThanOrEqual(5);
    expect(DEMO_EINKAUF).toHaveLength(4);
    expect(DEMO_AUFGABEN.every((a) => a.raumKey.trim().length > 0 && a.punkte > 0)).toBe(true);
    expect(DEMO_EINKAUF.every((e) => e.nameKey.trim().length > 0 && e.menge.trim().length > 0)).toBe(true);
  });

  it("Fortschritt ist ruhig gedeckelt", () => {
    expect(demoFortschritt({ geschafft: 3, ziel: 5 })).toBe(60);
    expect(demoFortschritt({ geschafft: 5, ziel: 5 })).toBe(100);
    expect(demoFortschritt({ geschafft: 9, ziel: 5 })).toBe(100);
    expect(demoFortschritt({ geschafft: 1, ziel: 0 })).toBe(0);
    expect(demoText({ geschafft: 3, ziel: 5 })).toBe("3 von 5");
  });
});
