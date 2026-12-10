import { describe, expect, it } from "vitest";
import { hashCode, verifyCode } from "@/lib/codes";
import { planCodeChange, type CodeChangeInput } from "./codeChange";

const OLD_HASH = hashCode("27216");

function input(overrides: Partial<CodeChangeInput> = {}): CodeChangeInput {
  return {
    viewerRole: "FAMILY",
    viewerId: "nico",
    targetId: "nico",
    storedHash: OLD_HASH,
    oldCode: "27216",
    newCode: "4821",
    repeat: "4821",
    ...overrides,
  };
}

describe("Code ändern – Länge und Zeichen", () => {
  it("nimmt 4 Ziffern an", () => {
    expect(planCodeChange(input())).toEqual({ ok: true, code: "4821" });
  });

  it("nimmt 6 Ziffern an", () => {
    expect(planCodeChange(input({ newCode: "482913", repeat: "482913" }))).toEqual({
      ok: true,
      code: "482913",
    });
  });

  it("lehnt 3 Ziffern ab", () => {
    const result = planCodeChange(input({ newCode: "482", repeat: "482" }));
    expect(result.ok).toBe(false);
  });

  it("lehnt 7 Ziffern ab", () => {
    const result = planCodeChange(input({ newCode: "4829137", repeat: "4829137" }));
    expect(result.ok).toBe(false);
  });

  it("lehnt Buchstaben ab", () => {
    const result = planCodeChange(input({ newCode: "12a4", repeat: "12a4" }));
    expect(result.ok).toBe(false);
  });
});

describe("Code ändern – zu leicht zu erraten", () => {
  it("lehnt 0000 mit Grund ab", () => {
    const result = planCodeChange(input({ newCode: "0000", repeat: "0000" }));
    expect(result).toEqual({
      ok: false,
      error: "0000 ist zu leicht zu erraten. Bitte einen anderen Code wählen.",
    });
  });

  it("lehnt 1234 mit Grund ab", () => {
    const result = planCodeChange(input({ newCode: "1234", repeat: "1234" }));
    expect(result).toEqual({
      ok: false,
      error: "1234 ist zu leicht zu erraten. Bitte einen anderen Code wählen.",
    });
  });

  it("lehnt 1111 ab", () => {
    expect(planCodeChange(input({ newCode: "1111", repeat: "1111" })).ok).toBe(false);
  });
});

describe("Code ändern – alter Code und Rolle", () => {
  it("verlangt den alten Code von Familienmitgliedern", () => {
    const result = planCodeChange(input({ oldCode: "" }));
    expect(result).toEqual({ ok: false, error: "Bitte den alten Code eingeben." });
  });

  it("lehnt einen falschen alten Code ab", () => {
    const result = planCodeChange(input({ oldCode: "99999" }));
    expect(result).toEqual({ ok: false, error: "Der alte Code stimmt nicht." });
  });

  it("nimmt den richtigen alten Code an", () => {
    expect(planCodeChange(input({ oldCode: "27216" })).ok).toBe(true);
  });

  it("lässt Admins ohne alten Code ändern", () => {
    const result = planCodeChange(
      input({ viewerRole: "ADMIN", viewerId: "nico", targetId: "selina", oldCode: "" }),
    );
    expect(result).toEqual({ ok: true, code: "4821" });
  });

  it("lässt Familienmitglieder nicht an fremde Codes", () => {
    const result = planCodeChange(input({ targetId: "selina" }));
    expect(result).toEqual({ ok: false, error: "Du kannst nur deinen eigenen Code ändern." });
  });

  it("lehnt Gäste ab", () => {
    expect(planCodeChange(input({ viewerRole: "GUEST" })).ok).toBe(false);
  });

  it("verlangt gleiche Wiederholung", () => {
    const result = planCodeChange(input({ repeat: "4822" }));
    expect(result).toEqual({ ok: false, error: "Die beiden neuen Codes stimmen nicht überein." });
  });
});

describe("Code ändern – gespeichert wird nur der Hash", () => {
  it("hasht den neuen Code und erkennt ihn sofort", () => {
    const plan = planCodeChange(input({ newCode: "482913", repeat: "482913" }));
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    const stored = hashCode(plan.code);
    expect(stored).not.toBe(plan.code);
    expect(stored).not.toContain(plan.code);

    // Derselbe Hash, den die Anmeldung prüft: der neue Code gilt sofort.
    expect(verifyCode("482913", stored)).toBe(true);
    expect(verifyCode("482914", stored)).toBe(false);
  });
});
