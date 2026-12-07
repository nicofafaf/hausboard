/**
 * 3D-Stufe der Figuren: derselbe Seed wie beim SVG-Porträt, nur in Farbe,
 * Modell und Animation übersetzt. Reine Funktionen – die Szene selbst bleibt
 * im Client, damit hier alles ohne WebGL testbar ist.
 */
import {
  avatarColors,
  optionFor,
  parseAvatarSeed,
  type Avatar,
} from "./avatar";

export type AvatarModel = "male" | "female";

/** Die Modelle liegen auf dem Server unter /3d, nicht im Repo. */
export const AVATAR_MODELS: Record<AvatarModel, string> = {
  male: "/3d/char/base_male.glb",
  female: "/3d/char/base_female.glb",
};

export const AVATAR_ANIMATIONS = "/3d/anim/ual1.glb";

export interface Avatar3dLook {
  model: AvatarModel;
  modelUrl: string;
  skin: string;
  shirt: string;
  hair: string;
  /** Körpergröße als Skalierung um die Standlinie. */
  height: number;
  /** Einfache Kappe in dieser Farbe, sonst null. */
  hat: { color: string } | null;
  /** Glatze: dann keine Haarkappe über dem Kopf. */
  hasHair: boolean;
}

/**
 * Weibliche Seeds tragen Bob, lange Haare oder Zopf; lockige Haare gelten als
 * neutral, alles andere als männlich. Neutrale Seeds nehmen das Männermodell.
 */
export function avatarModelFor(avatar: Avatar): AvatarModel {
  const hair = optionFor("hair", avatar).id;
  return hair === "bob" || hair === "lang" || hair === "zopf" ? "female" : "male";
}

const HEIGHT_SCALE: Record<string, number> = { klein: 0.9, mittel: 1, gross: 1.1 };

export function avatar3dLook(seedOrAvatar: string | Avatar | null | undefined): Avatar3dLook {
  const avatar: Avatar =
    typeof seedOrAvatar === "string" || seedOrAvatar == null
      ? parseAvatarSeed(seedOrAvatar as string | null | undefined)
      : seedOrAvatar;
  const colors = avatarColors(avatar);
  const hat = optionFor("hat", avatar);
  const model = avatarModelFor(avatar);

  return {
    model,
    modelUrl: AVATAR_MODELS[model],
    skin: colors.skin,
    shirt: colors.shirt,
    hair: colors.hair,
    height: HEIGHT_SCALE[optionFor("height", avatar).id] ?? 1,
    hat: hat.id === "keine" ? null : { color: hat.color ?? "#a2453f" },
    hasHair: optionFor("hair", avatar).id !== "glatze",
  };
}

export type MotionRole = "idle" | "walk" | "cheer" | "nod";

/**
 * Clip-Namen kommen zur Laufzeit aus der Bibliothek. Die Reihenfolge ist
 * Absicht: der erste Treffer gewinnt, und wenn nichts passt, bleibt die
 * Figur einfach stehen.
 */
const CLIP_PREFERENCES: Record<MotionRole, RegExp[]> = {
  idle: [/^Idle_Loop$/i, /^idle$/i, /idle/i],
  walk: [/^Walk_Loop$/i, /^Walk_Formal_Loop$/i, /^Jog_Fwd_Loop$/i, /walk/i, /jog|run/i],
  cheer: [/^Dance_Loop$/i, /cheer|victory|celebrat/i, /dance/i],
  nod: [/^Interact$/i, /nod|agree/i, /talk/i],
};

export function pickClip(names: readonly string[], role: MotionRole): string | null {
  for (const pattern of CLIP_PREFERENCES[role]) {
    const hit = names.find((name) => pattern.test(name));
    if (hit) return hit;
  }
  return null;
}

export interface ThreePresence {
  /** Erst nach dem Mounten darf die Szene überhaupt laden. */
  mounted: boolean;
  webgl: boolean;
  reducedMotion: boolean;
  /** Ein Modell ist gescheitert – dann bleibt es beim SVG. */
  failed: boolean;
}

export function shouldUse3d(state: ThreePresence): boolean {
  return state.mounted && state.webgl && !state.reducedMotion && !state.failed;
}

export interface ThreeQuality {
  shadows: boolean;
  dpr: number;
}

/** Unter 40 Bildern je Sekunde wird gespart: keine Schatten, Pixelverhältnis 1. */
export function qualityFor(fps: number | null): ThreeQuality {
  if (fps !== null && fps < 40) return { shadows: false, dpr: 1 };
  return { shadows: true, dpr: 2 };
}

/** Durchschnitt der letzten Bilder; null, solange nichts gemessen wurde. */
export function averageFps(frames: readonly number[]): number | null {
  if (frames.length === 0) return null;
  const sum = frames.reduce((total, value) => total + value, 0);
  return sum / frames.length;
}

/** Kamera-Abstand so, dass eine Figur von 1,8 Einheiten sicher im Bild steht. */
export function stageCameraHeight(figures: number): number {
  if (figures <= 1) return 2.4;
  if (figures <= 3) return 2.8;
  return 3.2;
}
