import { describe, expect, it } from "vitest";
import {
  AUFGABEN_PAKETE,
  fehlendeAufgaben,
  findePaket,
  naechsteFrei,
  paketAnzahl,
  paketVorschau,
  parsePaketStand,
  schluesselFuerImport,
} from "./pakete";

describe("W5 Vorlagen-Pakete", () => {
  it("hat fünf Pakete mit eindeutigen Schlüsseln und 4–5 Aufgaben", () => {
    expect(AUFGABEN_PAKETE.map((paket) => paket.key)).toEqual(["bad", "kueche", "muell", "waesche", "garten"]);
    const keys = AUFGABEN_PAKETE.flatMap((paket) => paket.aufgaben.map((task) => task.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const paket of AUFGABEN_PAKETE) {
      expect(paket.aufgaben.length).toBeGreaterThanOrEqual(4);
      expect(paket.aufgaben.length).toBeLessThanOrEqual(5);
      for (const task of paket.aufgaben) {
        expect(task.key.startsWith(`paket.${paket.key}.`)).toBe(true);
        expect(task.points).toBeGreaterThan(0);
        expect(task.areaId.length).toBeGreaterThan(0);
      }
    }
  });

  it("legt feste Importkennungen und findet fehlende Aufgaben ohne Dopplung", () => {
    const bad = findePaket("bad")!;
    expect(schluesselFuerImport("bad", "paket.bad.toilette")).toBe("vorlage:bad:paket.bad.toilette");
    const vorhanden = [schluesselFuerImport("bad", bad.aufgaben[0].key)];
    const fehlend = fehlendeAufgaben(bad, vorhanden);
    expect(fehlend.length).toBe(bad.aufgaben.length - 1);
    expect(fehlend.some((task) => task.key === bad.aufgaben[0].key)).toBe(false);
    // Zweiter Import: alles vorhanden, nichts fehlt.
    const alle = bad.aufgaben.map((task) => schluesselFuerImport("bad", task.key));
    expect(fehlendeAufgaben(bad, alle)).toEqual([]);
    // Dopplung über Titel und Bereich wird ebenfalls erkannt.
    expect(fehlendeAufgaben(bad, [], [`${bad.aufgaben[1].title}|bad_ug`]).some((task) => task.key === bad.aufgaben[1].key)).toBe(false);
  });

  it("macht eine ruhige Vorschau und zählt den Stand je Paket", () => {
    const kueche = findePaket("kueche")!;
    const vorschau = paketVorschau(kueche);
    expect(vorschau.length).toBe(kueche.aufgaben.length);
    expect(vorschau[0].punkte).toMatch(/^\d+ Punkte$/);
    const stand = parsePaketStand(
      JSON.stringify({ pakete: { kueche: [schluesselFuerImport("kueche", kueche.aufgaben[0].key)] }, updatedAt: "2027-01-02T00:00:00.000Z" }),
    );
    expect(paketAnzahl(kueche, stand)).toBe(1);
    expect(paketAnzahl(findePaket("bad")!, stand)).toBe(0);
  });

  it("fällt bei kaputtem Stand still auf leer zurück und vergibt freie Sortiernummern", () => {
    expect(parsePaketStand("{kaputt")).toEqual({ pakete: {}, updatedAt: "" });
    expect(parsePaketStand(null)).toEqual({ pakete: {}, updatedAt: "" });
    expect(naechsteFrei([])).toBe(600);
    expect(naechsteFrei([600, 601, 603])).toBe(602);
  });
});
