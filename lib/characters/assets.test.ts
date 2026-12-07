import { describe, expect, it } from "vitest";
import { encodeAvatar, parseAvatarSeed, DEFAULT_AVATAR } from "../avatar";
import {
  CHARACTER_ASSETS,
  CHARACTER_PARTS,
  STYLE_FIELDS,
  assetFor,
  assetsOf,
  avatarWithStyles,
  defaultStyles,
  describeStyles,
  resolveStyles,
  stylesFromForm,
} from "./assets";

const seed = (values: Partial<typeof DEFAULT_AVATAR>) => encodeAvatar({ ...DEFAULT_AVATAR, ...values });

describe("Asset-Katalog", () => {
  it("kennt zwei Körper mit den echten Serverpfaden", () => {
    expect(assetsOf("body").map((asset) => [asset.id, asset.path])).toEqual([
      ["body_male", "/3d/char/base_male.glb"],
      ["body_female", "/3d/char/base_female.glb"],
    ]);
  });

  it("führt die fünf Frisuren mit deutschen Namen", () => {
    expect(assetsOf("hair").map((asset) => asset.label)).toEqual([
      "Dutt",
      "Kurz",
      "Kurz feminin",
      "Lang",
      "Seitenscheitel",
    ]);
    expect(assetsOf("hair").every((asset) => asset.path.startsWith("/3d/char/hair/Hair_"))).toBe(true);
  });

  it("hat einen Bart und zwei Augenbrauen – plus „kein Bart“ als echte Kachel", () => {
    expect(assetsOf("beard").map((asset) => asset.label)).toEqual(["Kein Bart", "Bart"]);
    expect(assetsOf("beard").find((asset) => asset.id === "beard_full")?.path).toBe(
      "/3d/char/hair/Hair_Beard.glb",
    );
    expect(assetsOf("brows").map((asset) => asset.label)).toEqual(["Regulär", "Feminin"]);
  });

  it("hat eindeutige Kennungen, die zur Kategorie passen", () => {
    const ids = CHARACTER_ASSETS.map((asset) => asset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const asset of CHARACTER_ASSETS) {
      expect(assetFor(asset.kind, asset.id)?.id).toBe(asset.id);
    }
    // Falsche Kategorie wird abgewiesen, nicht umgedeutet.
    expect(assetFor("body", "hair_long")).toBeUndefined();
  });

  it("beschreibt alle vier Kategorien der Reihe nach", () => {
    expect(CHARACTER_PARTS.map((part) => part.kind)).toEqual(["body", "hair", "beard", "brows"]);
    expect(STYLE_FIELDS).toEqual(["body", "hair", "beard", "brows"]);
  });

  it("empfiehlt, sperrt aber nicht: jede Frisur steht für jede Person bereit", () => {
    const female = assetsOf("hair").filter((asset) => asset.fit === "female");
    const male = assetsOf("hair").filter((asset) => asset.fit === "male");
    expect(female.length).toBeGreaterThan(0);
    expect(male.length).toBeGreaterThan(0);
    // Der Katalog filtert nichts heraus – die Empfehlung ist nur ein Hinweis.
    expect(assetsOf("hair")).toHaveLength(5);
  });
});

describe("Vorgaben aus der bestehenden Figur", () => {
  it("nimmt für einen Kurzhaar-Seed den Kurzschnitt und den Männerkörper", () => {
    const styles = defaultStyles(seed({ hair: 0, beard: 0 }));
    expect(styles).toEqual({
      body: "body_male",
      hair: "hair_buzzed",
      beard: "beard_none",
      brows: "brows_regular",
    });
  });

  it("nimmt für lange Haare den Frauenkörper und weibliche Augenbrauen", () => {
    const styles = defaultStyles(seed({ hair: 2 }));
    expect(styles.body).toBe("body_female");
    expect(styles.hair).toBe("hair_long");
    expect(styles.brows).toBe("brows_female");
  });

  it("macht aus einem Bart-Seed einen echten Bart", () => {
    expect(defaultStyles(seed({ beard: 3 })).beard).toBe("beard_full");
  });

  it("fällt ohne Seed auf eine vollständige Figur zurück", () => {
    const styles = defaultStyles(null);
    expect(styles).toEqual({
      body: "body_male",
      hair: "hair_buzzed",
      beard: "beard_none",
      brows: "brows_regular",
    });
  });

  it("gibt immer gültige Kennungen aus", () => {
    for (let hair = 0; hair < 6; hair += 1) {
      const styles = defaultStyles(seed({ hair }));
      for (const field of STYLE_FIELDS) {
        expect(assetFor(field, styles[field])).toBeDefined();
      }
    }
  });
});

describe("Speicherwerte prüfen", () => {
  it("übernimmt gültige Werte unverändert", () => {
    const styles = resolveStyles(
      { body: "body_female", hair: "hair_buns", beard: "beard_full", brows: "brows_female" },
      seed({ hair: 0 }),
    );
    expect(styles).toEqual({
      body: "body_female",
      hair: "hair_buns",
      beard: "beard_full",
      brows: "brows_female",
    });
  });

  it("ersetzt unbekannte und vertauschte Werte durch die Vorgabe", () => {
    const styles = resolveStyles(
      { body: "hair_long", hair: "gibt-es-nicht", beard: 7, brows: null },
      seed({ hair: 0, beard: 0 }),
    );
    expect(styles).toEqual(defaultStyles(seed({ hair: 0, beard: 0 })));
  });

  it("liest Formularfelder wie Datenbankwerte", () => {
    const form = new Map<string, unknown>([
      ["body", "body_female"],
      ["hair", "hair_simple_parted"],
      ["beard", "beard_full"],
      ["brows", "brows_regular"],
    ]);
    expect(stylesFromForm((name) => form.get(name), seed({ hair: 0 }))).toEqual({
      body: "body_female",
      hair: "hair_simple_parted",
      beard: "beard_full",
      brows: "brows_regular",
    });
    expect(stylesFromForm(() => undefined, seed({ hair: 0 }))).toEqual(defaultStyles(seed({ hair: 0 })));
  });
});

describe("Dieselbe Figur ohne 3D", () => {
  it("bildet die gewählte Frisur auf die nächste Porträtform ab", () => {
    const base = seed({ hair: 0 });
    expect(avatarWithStyles(base, defaultStyles(base)).hair).toBe(0);
    const withLong = avatarWithStyles(base, {
      ...defaultStyles(base),
      hair: "hair_long",
    });
    expect(withLong.hair).toBe(2); // "lang"
    expect(withLong.hairColor).toBe(parseAvatarSeed(base).hairColor);
    expect(withLong.skin).toBe(parseAvatarSeed(base).skin);
  });

  it("lässt das Gesicht unverändert, wenn die Frisur keine Entsprechung hat", () => {
    const base = seed({ hair: 1 });
    expect(avatarWithStyles(base, { ...defaultStyles(base), hair: "gibt-es-nicht" })).toEqual(
      parseAvatarSeed(base),
    );
  });

  it("beschreibt die Wahl in einem Satz", () => {
    const base = seed({ hair: 0 });
    expect(describeStyles({ ...defaultStyles(base), hair: "hair_long", beard: "beard_full" })).toBe(
      "Lang · Bart · Augenbrauen regulär",
    );
    expect(describeStyles(defaultStyles(base))).toBe("Kurz · Augenbrauen regulär");
  });
});
