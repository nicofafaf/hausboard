import { describe, expect, it } from "vitest";
import {
  NACHT_AB_STUNDE,
  NACHT_BIS_STUNDE,
  NACHT_BRIGHTNESS,
  istNacht,
  nachtAttribut,
  nachtFaktor,
  nachtStufe,
  stundeInBerlin,
} from "./nacht";

describe("W6 Abends dunkler", () => {
  it("schaltet um 21:00 Berlin auf Nacht und um 07:00 zurück", () => {
    // Winterzeit: Berlin = UTC+1.
    expect(istNacht(new Date("2027-01-15T19:59:00Z"))).toBe(false); // 20:59 Berlin
    expect(istNacht(new Date("2027-01-15T20:00:00Z"))).toBe(true); // 21:00 Berlin
    expect(istNacht(new Date("2027-01-16T04:59:00Z"))).toBe(true); // 05:59 Berlin
    expect(istNacht(new Date("2027-01-16T05:59:00Z"))).toBe(true); // 06:59 Berlin
    expect(istNacht(new Date("2027-01-16T06:00:00Z"))).toBe(false); // 07:00 Berlin
  });

  it("rechnet auch in der Sommerzeit richtig (Berlin = UTC+2)", () => {
    expect(istNacht(new Date("2027-07-10T18:59:00Z"))).toBe(false); // 20:59 Berlin
    expect(istNacht(new Date("2027-07-10T19:00:00Z"))).toBe(true); // 21:00 Berlin
    expect(istNacht(new Date("2027-07-10T04:59:00Z"))).toBe(true); // 06:59 Berlin
    expect(istNacht(new Date("2027-07-10T05:00:00Z"))).toBe(false); // 07:00 Berlin
  });

  it("liefert Stufe, Faktor und Attribut", () => {
    const nacht = new Date("2027-01-15T20:30:00Z"); // 21:30 Berlin
    const tag = new Date("2027-01-15T10:00:00Z"); // 11:00 Berlin
    expect(nachtStufe(nacht)).toBe("nacht");
    expect(nachtStufe(tag)).toBe("tag");
    expect(nachtFaktor("nacht")).toBe(NACHT_BRIGHTNESS);
    expect(nachtFaktor("tag")).toBe(1);
    expect(nachtAttribut(nacht)).toBe("1");
    expect(nachtAttribut(tag)).toBe("0");
    expect(stundeInBerlin(new Date("2027-01-15T20:30:00Z"))).toBe(21);
    expect(NACHT_AB_STUNDE).toBe(21);
    expect(NACHT_BIS_STUNDE).toBe(7);
  });
});
