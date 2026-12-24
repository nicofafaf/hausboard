import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, encodeAvatar, parseAvatarSeed } from "../avatar";
import {
  ONBOARDING_STEPS,
  applyProfileAvatar,
  nextOnboardingStep,
  validateProfileName,
} from "./profile";

describe("Erster Start: Profil in drei Schritten", () => {
  it("hat genau Name, Gesicht und Farbe", () => {
    expect(ONBOARDING_STEPS.map((step) => step.label)).toEqual(["Name", "Gesicht", "Farbe"]);
    expect(nextOnboardingStep(0)).toBe(1);
    expect(nextOnboardingStep(1)).toBe(2);
    expect(nextOnboardingStep(2)).toBe(2);
    expect(nextOnboardingStep(-1)).toBe(0);
  });

  it("prüft den Namen in warmer Sprache", () => {
    expect(validateProfileName("  ")).toEqual({ ok: false, error: "Der Name fehlt. Gib einen Namen ein." });
    expect(validateProfileName("A")).toEqual({
      ok: false,
      error: "Der Name braucht mindestens zwei Zeichen.",
    });
    expect(validateProfileName("x".repeat(41))).toEqual({
      ok: false,
      error: "Der Name ist zu lang. Höchstens 40 Zeichen.",
    });
    expect(validateProfileName("  Mia  ")).toEqual({ ok: true, name: "Mia" });
  });

  it("setzt Gesicht und Shirtfarbe in den Figur-Seed", () => {
    const seed = encodeAvatar(applyProfileAvatar(DEFAULT_AVATAR, 2, "gruen"));
    const parsed = parseAvatarSeed(seed);
    expect(parsed.face).toBe(2);
    expect(parsed.shirt).toBe(2);
    // Andere Teile bleiben erhalten.
    expect(parsed.hair).toBe(DEFAULT_AVATAR.hair);
    expect(parsed.skin).toBe(DEFAULT_AVATAR.skin);
  });

  it("fällt bei unbekannter Farbe auf die erste sichere Wahl zurück", () => {
    const parsed = parseAvatarSeed(encodeAvatar(applyProfileAvatar(null, 99, "gibtsnicht")));
    expect(parsed.face).toBe(0);
    expect(parsed.shirt).toBe(0);
  });
});
