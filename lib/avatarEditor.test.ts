import { describe, expect, it } from "vitest";
import {
  AVATAR_FIELDS,
  DEFAULT_AVATAR,
  encodeAvatar,
  isAvatarSeed,
  parseAvatarSeed,
} from "./avatar";
import {
  EDITOR_STEPS,
  GUEST_EDITOR_STEPS,
  fieldsInSteps,
  type EditorStep,
} from "./avatarEditor";
import {
  beardStyleFor,
  browsStyleFor,
  hairStyleFor,
  stylesForField,
} from "./characters/assets";

const fieldIds = (steps: readonly EditorStep[]) => fieldsInSteps(steps);

describe("Die Schrittfolge ist ehrlich", () => {
  it("hat zwölf Schritte mit den verlangten Namen", () => {
    expect(EDITOR_STEPS).toHaveLength(12);
    expect(EDITOR_STEPS.map((step) => step.label)).toEqual([
      "Körper",
      "Hautfarbe",
      "Haare",
      "Bart",
      "Augenbrauen",
      "Augen",
      "Gesicht",
      "Oberteil",
      "Hose",
      "Schuhe",
      "Accessoires",
      "Name",
    ]);
  });

  it("zeigt jede Einstellung genau einmal", () => {
    const fields = fieldIds(EDITOR_STEPS);
    expect(new Set(fields).size).toBe(fields.length);
    expect([...fields].sort()).toEqual(AVATAR_FIELDS.map((field) => field.id).sort());
  });

  it("hat genau einen Namensschritt und keine leeren Schritte", () => {
    const withName = EDITOR_STEPS.filter((step) => step.nameField);
    expect(withName).toHaveLength(1);
    expect(withName[0]?.id).toBe("name");
    for (const step of EDITOR_STEPS) {
      expect(step.question.length).toBeGreaterThan(0);
      if (!step.nameField) expect(step.groups.length).toBeGreaterThan(0);
    }
  });

  it("zeigt 3D, wo ein Modell da ist, und 2D nur bei Hose und Schuhen", () => {
    expect(EDITOR_STEPS.filter((step) => step.preview === "2d").map((step) => step.id)).toEqual([
      "hose",
      "schuhe",
    ]);
    expect(EDITOR_STEPS.filter((step) => step.preview === "3d")).toHaveLength(10);
  });

  it("beschriftet 2D-Details nur dort, wo das GLB die Feinheit nicht kennt", () => {
    expect(EDITOR_STEPS.filter((step) => step.detail === "portrait").map((step) => step.id)).toEqual([
      "haare",
      "bart",
      "brauen",
      "augen",
      "gesicht",
      "oberteil",
      "accessoires",
    ]);
  });

  it("die Gastversion bleibt bei vier Schritten", () => {
    expect(GUEST_EDITOR_STEPS).toHaveLength(4);
    const fields = fieldIds(GUEST_EDITOR_STEPS);
    expect(new Set(fields).size).toBe(fields.length);
  });
});

describe("Alte Seeds bleiben gültig", () => {
  it("liest einen 14 Zeichen langen Seed ohne Hose und Schuhe", () => {
    const legacy = "a" + "0".repeat(13);
    expect(legacy).toHaveLength(14);
    expect(isAvatarSeed(legacy)).toBe(true);
    const avatar = parseAvatarSeed(legacy);
    expect(avatar.pants).toBe(DEFAULT_AVATAR.pants);
    expect(avatar.shoes).toBe(DEFAULT_AVATAR.shoes);
    expect(avatar.face).toBe(0);
    expect(encodeAvatar(avatar)).toHaveLength(AVATAR_FIELDS.length + 1);
  });

  it("schreibt neue Seeds mit Hose und Schuhen", () => {
    const seed = encodeAvatar({ ...DEFAULT_AVATAR, pants: 2, shoes: 3 });
    expect(seed).toHaveLength(AVATAR_FIELDS.length + 1);
    const avatar = parseAvatarSeed(seed);
    expect(avatar.pants).toBe(2);
    expect(avatar.shoes).toBe(3);
  });
});

describe("3D-Teile folgen der Auswahl", () => {
  it("Bart und Brauen wechseln ohne zweites Menü", () => {
    expect(beardStyleFor({ ...DEFAULT_AVATAR, beard: 0 })).toBe("beard_none");
    expect(beardStyleFor({ ...DEFAULT_AVATAR, beard: 3 })).toBe("beard_full");
    expect(browsStyleFor({ ...DEFAULT_AVATAR, brows: 0 })).toBe("brows_regular");
    expect(browsStyleFor({ ...DEFAULT_AVATAR, brows: 3 })).toBe("brows_female");
  });

  it("eine Frisur aktualisiert nur die Frisur, nicht den Körper", () => {
    const current = {
      body: "body_female",
      hair: "hair_buzzed_female",
      beard: "beard_none",
      brows: "brows_regular",
    };
    const next = stylesForField({ ...DEFAULT_AVATAR, hair: 1 }, current, "hair");
    expect(next.body).toBe("body_female");
    expect(next.hair).toBe("hair_simple_parted");
    expect(hairStyleFor({ ...DEFAULT_AVATAR, hair: 0 }, "body_female")).toBe(
      "hair_buzzed_female",
    );
  });
});
