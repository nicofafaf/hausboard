import { describe, expect, it } from "vitest";
import { parseCardName, parseCardRole, photoProblem } from "./personCard";

describe("Name im Personen-Blatt", () => {
  it("schneidet Leerzeichen ab und presst doppelte", () => {
    expect(parseCardName("  Selina   K.  ")).toEqual({ ok: true, name: "Selina K." });
  });

  it("braucht einen Namen", () => {
    expect(parseCardName("   ").ok).toBe(false);
  });

  it("bleibt bei 40 Zeichen", () => {
    expect(parseCardName("x".repeat(41)).ok).toBe(false);
    expect(parseCardName("x".repeat(40)).ok).toBe(true);
  });
});

describe("Rolle im Personen-Blatt", () => {
  it("nimmt Admin, Familie und Freund", () => {
    expect(parseCardRole("admin")).toBe("ADMIN");
    expect(parseCardRole("FAMILY")).toBe("FAMILY");
    expect(parseCardRole("friend")).toBe("FRIEND");
  });

  it("nimmt keinen Gast und kein TV", () => {
    expect(parseCardRole("GUEST")).toBeNull();
    expect(parseCardRole("TV")).toBeNull();
    expect(parseCardRole("")).toBeNull();
  });
});

describe("Foto im Personen-Blatt", () => {
  it("lässt ein leeres Feld durch", () => {
    expect(photoProblem("", 0)).toBeNull();
  });

  it("nimmt nur Bilder bis 300 KB", () => {
    expect(photoProblem("image/png", 120_000)).toBeNull();
    expect(photoProblem("application/pdf", 120_000)).toContain("Bild");
    expect(photoProblem("image/jpeg", 400_000)).toContain("300 KB");
  });
});
