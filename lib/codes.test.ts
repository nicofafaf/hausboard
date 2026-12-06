import { describe, expect, it } from "vitest";
import {
  generateCode,
  hashCode,
  isWellFormedCode,
  normalizeCode,
  verifyCode,
} from "./codes";

describe("Code-Format", () => {
  it("akzeptiert vier bis sechs Ziffern", () => {
    expect(isWellFormedCode("1234")).toBe(true);
    expect(isWellFormedCode("123456")).toBe(true);
    expect(isWellFormedCode("123")).toBe(false);
    expect(isWellFormedCode("1234567")).toBe(false);
    expect(isWellFormedCode("12a4")).toBe(false);
  });

  it("normalisiert Eingaben auf Ziffern", () => {
    expect(normalizeCode(" 12 34 ")).toBe("1234");
    expect(normalizeCode("12-34")).toBe("1234");
    expect(normalizeCode("1234567")).toBe("123456");
    expect(normalizeCode("abc")).toBe("");
  });

  it("erzeugt Codes mit der gewünschten Länge und führenden Nullen", () => {
    expect(generateCode(4)).toMatch(/^\d{4}$/);
    expect(generateCode(6)).toMatch(/^\d{6}$/);
    expect(generateCode(5)).toMatch(/^\d{5}$/);
    const many = Array.from({ length: 40 }, () => generateCode(5));
    expect(new Set(many).size).toBeGreaterThan(1);
  });
});

describe("Hashing", () => {
  const code = "04217";
  const stored = hashCode(code);

  it("speichert keinen Klartext und kein Muster des Codes", () => {
    expect(stored).not.toContain(code);
    expect(stored.startsWith("s1$")).toBe(true);
    expect(stored.split("$")).toHaveLength(6);
  });

  it("prüft den richtigen Code und lehnt falsche ab", () => {
    expect(verifyCode(code, stored)).toBe(true);
    expect(verifyCode("04218", stored)).toBe(false);
    expect(verifyCode("", stored)).toBe(false);
    expect(verifyCode(code, null)).toBe(false);
    expect(verifyCode(code, "kaputt")).toBe(false);
  });

  it("salzt jeden Hash neu – gleicher Code ergibt andere Hashes", () => {
    const second = hashCode(code);
    expect(second).not.toBe(stored);
    expect(verifyCode(code, second)).toBe(true);
  });
});
