import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brettFields } from "./brett-layout";
import {
  SOCKEL_IDS,
  feldSockelId,
  feldSymbolNummer,
  feldSymbolPfad,
  sockelVerteilung,
} from "./feld-symbole";

describe("feld-symbole", () => {
  it("verteilt die 20 Felder auf acht Sockel-Typen, jeder Typ ist belegt", () => {
    const felder = brettFields();
    expect(felder).toHaveLength(20);
    const verteilung = sockelVerteilung(felder.map((feld) => feld.effect));
    expect(Object.keys(verteilung)).toHaveLength(8);
    for (const id of SOCKEL_IDS) expect(verteilung[id]).toBeGreaterThan(0);
    expect(Object.values(verteilung).reduce((summe, wert) => summe + wert, 0)).toBe(20);
  });

  it("gibt jedem Feld ein eigenes Kartenmotiv aus karte-01..20", () => {
    const nummern = Array.from({ length: 20 }, (_, index) => feldSymbolNummer(index));
    expect(new Set(nummern).size).toBe(20);
    expect(Math.min(...nummern)).toBe(1);
    expect(Math.max(...nummern)).toBe(20);
    expect(feldSymbolPfad(0)).toBe("/assets/icons/karten/karte-01.svg");
    expect(feldSymbolPfad(19)).toBe("/assets/icons/karten/karte-20.svg");
  });

  it("jede Symbol-Datei liegt im Repo", () => {
    for (let index = 0; index < 20; index += 1) {
      const datei = path.join(process.cwd(), "public", feldSymbolPfad(index));
      expect(existsSync(datei), datei).toBe(true);
    }
  });

  it("ordnet jeden Feldeffekt einem der acht Sockel zu", () => {
    for (const feld of brettFields()) {
      expect(SOCKEL_IDS).toContain(feldSockelId(feld.effect));
    }
  });
});
