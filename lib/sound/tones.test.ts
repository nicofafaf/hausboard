import { describe, expect, it } from "vitest";
import { TONES, canPlaySound, effectiveSound } from "./tones";

describe("Fünf Töne", () => {
  it("kennt genau fünf Signale", () => {
    expect(Object.keys(TONES).sort()).toEqual(
      ["done", "error", "sheetClose", "sheetOpen", "tvSwitch"].sort(),
    );
  });

  it("spielt für „erledigt“ zwei Töne aufsteigend", () => {
    const notes = TONES.done.notes;
    expect(notes).toHaveLength(2);
    expect(notes[1].freq).toBeGreaterThan(notes[0].freq);
    expect(notes[1].at).toBeGreaterThan(notes[0].at);
  });

  it("bleibt kurz und leise", () => {
    for (const spec of Object.values(TONES)) {
      expect(spec.gain).toBeLessThanOrEqual(0.06);
      for (const note of spec.notes) {
        expect(note.ms).toBeLessThanOrEqual(200);
      }
    }
  });
});

describe("Ton-Schalter je Person", () => {
  it("ist auf dem Handy an und am TV aus", () => {
    expect(effectiveSound(null, "FAMILY")).toBe(true);
    expect(effectiveSound(null, "ADMIN")).toBe(true);
    expect(effectiveSound(null, "TV")).toBe(false);
  });

  it("folgt der eigenen Wahl", () => {
    expect(effectiveSound(false, "FAMILY")).toBe(false);
    expect(effectiveSound(true, "TV")).toBe(true);
  });
});

describe("Ton nur nach Berührung", () => {
  it("schweigt vor der ersten Geste", () => {
    expect(canPlaySound({ enabled: true, unlocked: false })).toBe(false);
  });

  it("spielt nach der Geste, wenn Ton an ist", () => {
    expect(canPlaySound({ enabled: true, unlocked: true })).toBe(true);
    expect(canPlaySound({ enabled: false, unlocked: true })).toBe(false);
  });
});
