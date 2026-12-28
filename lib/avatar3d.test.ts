import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AvatarPortrait from "../components/avatar/AvatarPortrait";
import {
  AVATAR_MODELS,
  avatar3dLook,
  avatarModelFor,
  averageFps,
  pickClip,
  qualityFor,
  shouldUse3d,
  stageCameraHeight,
} from "./avatar3d";
import { DEFAULT_AVATAR, encodeAvatar, parseAvatarSeed, type Avatar } from "./avatar";

const seed = (patch: Partial<Avatar> = {}) => encodeAvatar({ ...DEFAULT_AVATAR, ...patch });

describe("Seed wird zur 3D-Figur", () => {
  it("liefert für denselben Seed dieselben Farben", () => {
    const first = avatar3dLook(seed());
    const second = avatar3dLook(seed());
    expect(first).toEqual(second);
    expect(first.skin).toMatch(/^#[0-9a-f]{6}$/i);
    expect(first.shirt).toMatch(/^#[0-9a-f]{6}$/i);
    expect(first.hair).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("übernimmt Hautton, Shirt- und Haarfarbe aus dem Seed", () => {
    const look = avatar3dLook(seed({ skin: 4, shirt: 2, hairColor: 3 }));
    expect(look.skin).toBe("rgba(154, 163, 173, 0.9)");
    expect(look.shirt).toBe("#9aa3ad");
    expect(look.hair).toBe("#c9a227");
  });

  it("skaliert die Körpergröße und setzt die Kappe", () => {
    const klein = avatar3dLook(seed({ height: 0 }));
    const gross = avatar3dLook(seed({ height: 2 }));
    expect(klein.height).toBeLessThan(gross.height);
    expect(avatar3dLook(seed({ hat: 0 })).hat).toBeNull();
    expect(avatar3dLook(seed({ hat: 1 })).hat?.color).toMatch(/^#[0-9a-f]{6}$/i);
    // Glatze bekommt keine Haarkappe, alle anderen schon.
    expect(avatar3dLook(seed({ hair: 5 })).hasHair).toBe(false);
    expect(avatar3dLook(seed({ hair: 0 })).hasHair).toBe(true);
  });

  it("kaputter Seed ergibt die Standardfigur", () => {
    expect(avatar3dLook("quatsch")).toEqual(
      avatar3dLook(encodeAvatar(parseAvatarSeed(encodeAvatar(DEFAULT_AVATAR)))),
    );
  });
});

describe("Modellwahl nach Seed", () => {
  it("weibliche Seeds nehmen das Frauenmodell", () => {
    for (const hair of [1, 2, 4]) {
      expect(avatarModelFor({ ...DEFAULT_AVATAR, hair })).toBe("female");
      expect(avatar3dLook(seed({ hair })).modelUrl).toBe(AVATAR_MODELS.female);
    }
  });

  it("männliche Seeds nehmen das Männermodell", () => {
    for (const hair of [0, 3, 5]) {
      expect(avatarModelFor({ ...DEFAULT_AVATAR, hair })).toBe("male");
      expect(avatar3dLook(seed({ hair })).modelUrl).toBe(AVATAR_MODELS.male);
    }
  });

  it("neutrale Seeds landen beim Männermodell", () => {
    // Lockige Haare gelten als neutral.
    expect(avatar3dLook(seed({ hair: 3 })).modelUrl).toBe("/3d/char/base_male.glb");
  });
});

describe("Animationsauswahl", () => {
  const names = ["A_TPose", "Idle_Loop", "Walk_Loop", "Dance_Loop", "Interact", "Jog_Fwd_Loop"];

  it("findet Ruhe, Gehen, Jubeln und Nicken", () => {
    expect(pickClip(names, "idle")).toBe("Idle_Loop");
    expect(pickClip(names, "walk")).toBe("Walk_Loop");
    expect(pickClip(names, "cheer")).toBe("Dance_Loop");
    expect(pickClip(names, "nod")).toBe("Interact");
  });

  it("greift auf ähnliche Namen zurück", () => {
    expect(pickClip(["Idle_Talking_Loop", "Jog_Fwd_Loop", "Dance_Loop"], "idle")).toBe(
      "Idle_Talking_Loop",
    );
    expect(pickClip(["Jog_Fwd_Loop"], "walk")).toBe("Jog_Fwd_Loop");
  });

  it("fehlt ein Clip, kommt null zurück – die Figur steht still", () => {
    expect(pickClip([], "walk")).toBeNull();
    expect(pickClip(["A_TPose"], "cheer")).toBeNull();
  });
});

describe("Wann 3D läuft", () => {
  it("nur nach dem Mounten, mit WebGL und ohne reduzierte Bewegung", () => {
    expect(shouldUse3d({ mounted: false, webgl: true, reducedMotion: false, failed: false })).toBe(
      false,
    );
    expect(shouldUse3d({ mounted: true, webgl: false, reducedMotion: false, failed: false })).toBe(
      false,
    );
    expect(shouldUse3d({ mounted: true, webgl: true, reducedMotion: true, failed: false })).toBe(
      false,
    );
    expect(shouldUse3d({ mounted: true, webgl: true, reducedMotion: false, failed: true })).toBe(
      false,
    );
    expect(shouldUse3d({ mounted: true, webgl: true, reducedMotion: false, failed: false })).toBe(
      true,
    );
  });

  it("reduzierte Bewegung schaltet die Szene ab", () => {
    expect(shouldUse3d({ mounted: true, webgl: true, reducedMotion: true, failed: false })).toBe(
      false,
    );
  });
});

describe("Bildrate und Qualität", () => {
  it("mittelt die letzten Bilder", () => {
    expect(averageFps([])).toBeNull();
    expect(averageFps([60, 60, 30])).toBe(50);
  });

  it("unter 40 Bildern werden Schatten und Pixelverhältnis reduziert", () => {
    expect(qualityFor(60)).toEqual({ shadows: true, dpr: 2 });
    expect(qualityFor(39)).toEqual({ shadows: false, dpr: 1 });
    expect(qualityFor(null)).toEqual({ shadows: true, dpr: 2 });
  });

  it("die Kamera rückt bei mehr Figuren weiter weg", () => {
    expect(stageCameraHeight(1)).toBeLessThan(stageCameraHeight(3));
  });
});

describe("Kein Canvas ohne Client", () => {
  it("das SVG-Porträt enthält kein Canvas", () => {
    const html = renderToStaticMarkup(
      createElement(AvatarPortrait, { seed: encodeAvatar(DEFAULT_AVATAR) }),
    );
    expect(html).toContain("<svg");
    expect(html).not.toContain("<canvas");
  });

  it("die Szene ist als Client-Modul markiert", async () => {
    const fs = await import("node:fs/promises");
    for (const file of [
      "components/avatar3d/AvatarScene.tsx",
      "components/avatar3d/Avatar3dStage.tsx",
    ]) {
      const source = await fs.readFile(file, "utf8");
      expect(source.startsWith('"use client"')).toBe(true);
    }
  });
});
