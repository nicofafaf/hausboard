import { describe, expect, it } from "vitest";
import {
  GLUECK_PECH,
  KATEGORIEN,
  SCHAETZFRAGEN,
  SYNDIKAT,
  istGueltigesWort,
  normiereWort,
} from "./content";

describe("KOPFGELD Inhalte", () => {
  it("hat 80 Schätzfragen mit positiver Antwort", () => {
    expect(SCHAETZFRAGEN.length).toBeGreaterThanOrEqual(80);
    expect(new Set(SCHAETZFRAGEN.map((q) => q.id)).size).toBe(SCHAETZFRAGEN.length);
    for (const frage of SCHAETZFRAGEN) {
      expect(frage.frage.length).toBeGreaterThan(8);
      expect(frage.antwort).toBeGreaterThan(0);
    }
  });

  it("hat 80 Kategorien mit eindeutigen Antworten je Liste", () => {
    expect(KATEGORIEN.length).toBeGreaterThanOrEqual(80);
    expect(new Set(KATEGORIEN.map((k) => k.id)).size).toBe(KATEGORIEN.length);
    for (const kat of KATEGORIEN) {
      expect(kat.antworten.length).toBeGreaterThanOrEqual(6);
      const normal = kat.antworten.map(normiereWort);
      expect(new Set(normal).size).toBe(normal.length);
      for (const wort of kat.antworten) {
        expect(wort).not.toMatch(/[\s-]/);
        expect(normiereWort(wort)[0]).toBe(normiereWort(kat.buchstabe)[0]);
      }
    }
  });

  it("prüft Wörter serverseitig mit Umlauten", () => {
    const kat = KATEGORIEN.find((k) => k.id === "k04")!;
    expect(istGueltigesWort(kat.id, "lehrer")).toBe(true);
    expect(istGueltigesWort(kat.id, "LEHRER")).toBe(true);
    expect(istGueltigesWort(kat.id, "Arzt")).toBe(false);
    expect(istGueltigesWort(kat.id, "")).toBe(false);
    expect(istGueltigesWort(kat.id, "zwei wörter")).toBe(false);
    expect(normiereWort("Übung")).toBe("UEBUNG");
  });

  it("hat 15 Glück/Pech-Ereignisse mit höchstens 8 Wörtern", () => {
    expect(GLUECK_PECH).toHaveLength(15);
    expect(new Set(GLUECK_PECH.map((e) => e.id)).size).toBe(15);
    for (const e of GLUECK_PECH) {
      const woerter = e.text.replace(/[.,!?]/g, "").split(/\s+/).filter(Boolean);
      expect(woerter.length).toBeLessThanOrEqual(8);
    }
  });

  it("hat acht Syndikat-Ereignisse", () => {
    expect(SYNDIKAT).toHaveLength(8);
  });
});
