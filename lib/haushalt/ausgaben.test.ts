import { describe, expect, it } from "vitest";
import {
  centsZuEingabe,
  formatEuroCents,
  monatKey,
  monatLabel,
  monatPlus,
  monatVonDatum,
  parseEuroBetrag,
  summeFuerMonat,
  summeGesamt,
  summeJeMonat,
  type AusgabePosten,
} from "./ausgaben";

describe("W6 P11 Ausgaben: Betrag lesen und anzeigen", () => {
  it("liest deutsche und englische Schreibweise", () => {
    expect(parseEuroBetrag("12,50")).toEqual({ ok: true, cents: 1250 });
    expect(parseEuroBetrag("12.5")).toEqual({ ok: true, cents: 1250 });
    expect(parseEuroBetrag("12")).toEqual({ ok: true, cents: 1200 });
    expect(parseEuroBetrag(" 7 € ")).toEqual({ ok: true, cents: 700 });
    expect(parseEuroBetrag("")).toEqual({ ok: true, cents: null });
    expect(parseEuroBetrag(null)).toEqual({ ok: true, cents: null });
  });

  it("weist Unsinn und zu große Beträge ab", () => {
    expect(parseEuroBetrag("-5").ok).toBe(false);
    expect(parseEuroBetrag("abc").ok).toBe(false);
    expect(parseEuroBetrag("12,345").ok).toBe(false);
    expect(parseEuroBetrag("100000").ok).toBe(false);
    expect(parseEuroBetrag("0").ok).toBe(true);
  });

  it("formatiert Euro und Eingabewert", () => {
    expect(formatEuroCents(123450)).toContain("1.234,50");
    expect(formatEuroCents(null)).toBe("—");
    expect(centsZuEingabe(1250)).toBe("12,50");
    expect(centsZuEingabe(null)).toBe("");
  });
});

describe("W6 P11 Ausgaben: Monate und Summen", () => {
  const posten: AusgabePosten[] = [
    { id: "a", titel: "Bad putzen", art: "aufgabe", cents: 1250, monat: "2027-01-05" },
    { id: "b", titel: "Milch", art: "einkauf", cents: 250, monat: "2027-01" },
    { id: "c", titel: "Brot", art: "einkauf", cents: 300, monat: "2026-12" },
    { id: "d", titel: "Ohne", art: "einkauf", cents: 0, monat: "2027-01-06" },
  ];

  it("baut Monatsschlüssel und Labels", () => {
    expect(monatKey("2027-01-05")).toBe("2027-01");
    expect(monatPlus("2027-01", -1)).toBe("2026-12");
    expect(monatPlus("2026-12", 1)).toBe("2027-01");
    expect(monatLabel("2027-01")).toBe("Januar 2027");
    expect(monatVonDatum(new Date("2027-01-01T00:30:00Z"))).toBe("2027-01");
  });

  it("summiert je Monat, neueste zuerst", () => {
    const summen = summeJeMonat(posten);
    expect(summen.map((entry) => entry.monat)).toEqual(["2027-01", "2026-12"]);
    expect(summen[0]).toMatchObject({ totalCents: 1500, anzahl: 2 });
    expect(summen[1]).toMatchObject({ totalCents: 300, anzahl: 1 });
    expect(summeFuerMonat(posten, "2027-02")).toMatchObject({ totalCents: 0, anzahl: 0 });
    expect(summeGesamt(posten)).toBe(1800);
  });

  it("kommt mit leerer Liste klar", () => {
    expect(summeJeMonat([])).toEqual([]);
    expect(summeGesamt([])).toBe(0);
  });
});
