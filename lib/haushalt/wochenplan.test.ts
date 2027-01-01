import { describe, expect, it } from "vitest";
import {
  WOCHENPLAN_MAX_LAENGE,
  normalisiereWochenplanEintrag,
  parseWochenplan,
  serializeWochenplan,
  wochenplanHeute,
} from "./wochenplan";

describe("W5 Wochenplan", () => {
  it("liest gültiges JSON und verwirft Unbekanntes", () => {
    const plan = parseWochenplan(JSON.stringify({ "0": "Bad putzen", "4": "  Wäsche ", x: "nein", "9": "zu viel" }));
    expect(plan).toEqual({ "0": "Bad putzen", "4": "Wäsche" });
  });

  it("fällt bei kaputtem JSON still auf leer zurück", () => {
    expect(parseWochenplan("kein json")).toEqual({});
    expect(parseWochenplan(null)).toEqual({});
    expect(parseWochenplan("[1,2,3]")).toEqual({});
  });

  it("kürzt Einträge auf 60 Zeichen und fasst Leerraum zusammen", () => {
    const lang = "A".repeat(120);
    expect(normalisiereWochenplanEintrag(lang).length).toBe(WOCHENPLAN_MAX_LAENGE);
    expect(normalisiereWochenplanEintrag("  Bad   putzen \n")).toBe("Bad putzen");
    expect(normalisiereWochenplanEintrag(42)).toBe("");
  });

  it("serialisiert und liest denselben Plan zurück", () => {
    const plan = { "1": "Küche wischen", "6": "Wochenkontrolle" };
    expect(parseWochenplan(serializeWochenplan(plan))).toEqual(plan);
  });

  it("nennt die Hauptaufgabe für heute (0 = Montag … 6 = Sonntag)", () => {
    const plan = { "0": "Montag: Bad", "4": "Freitag: Wäsche" };
    expect(wochenplanHeute(plan, "2027-01-04")).toBe("Montag: Bad"); // Montag
    expect(wochenplanHeute(plan, "2027-01-08")).toBe("Freitag: Wäsche"); // Freitag
    expect(wochenplanHeute(plan, "2027-01-09")).toBeNull(); // Samstag leer
    expect(wochenplanHeute({}, "2027-01-04")).toBeNull();
  });
});
