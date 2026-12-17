/**
 * FamilieParty – Budget und Geräteklasse fürs 3D-Brett.
 *
 * Die Fassung (TV oder Handy) wird einmal pro Sitzung entschieden, nicht pro
 * Frame. Wird das Budget überschritten, sinkt zuerst die Schattenauflösung,
 * dann die Requisitenzahl; unter 30 fps geht es nicht.
 */

export type BrettProfile = "tv" | "phone";

export interface BrettBudget {
  profile: BrettProfile;
  /** Höchstzahl Draw Calls (Gate M: beide Profile unter 60). */
  maxDrawCalls: number;
  /** Höchstzahl Dreiecke. */
  maxTriangles: number;
  /** Summe der geladenen GLBs in Byte (Gate M: TV unter 10 MB). */
  maxLoadBytes: number;
  /** Größte erlaubte Texturkante in Pixeln (Gate M: 256). */
  maxTexturePx: number;
  /** Ziel-Bildrate. */
  targetFps: number;
  /** Untergrenze, die nicht unterschritten werden darf. */
  minFps: number;
  shadows: boolean;
  shadowMapSize: number;
}

export const BRETT_BUDGETS: Readonly<Record<BrettProfile, BrettBudget>> = {
  tv: {
    profile: "tv",
    maxDrawCalls: 60,
    maxTriangles: 140000,
    maxLoadBytes: 10_000_000,
    maxTexturePx: 256,
    targetFps: 60,
    minFps: 30,
    shadows: false,
    shadowMapSize: 0,
  },
  phone: {
    profile: "phone",
    maxDrawCalls: 60,
    maxTriangles: 80000,
    maxLoadBytes: 10_000_000,
    maxTexturePx: 256,
    targetFps: 60,
    minFps: 30,
    shadows: false,
    shadowMapSize: 0,
  },
};

/** Obergrenze der Pixeldichte für das Brett (TV und Handy). */
export const BRETT_MAX_DPR = 1.5;

/** Bis 700 px Fensterbreite gilt die Handy-Fassung. */
export const BRETT_PHONE_MAX_WIDTH = 700;

/** Wenig Arbeitsspeicher: 2 GB oder weniger meldet der Browser. */
export const BRETT_PHONE_MAX_MEMORY = 2;

export interface BrettDeviceInput {
  width: number;
  saveData?: boolean;
  deviceMemory?: number;
}

/** Einmal pro Sitzung: Handy bei schmalem Fenster, Datensparmodus oder wenig RAM. */
export function decideBrettProfile(input: BrettDeviceInput): BrettProfile {
  if (input.width <= BRETT_PHONE_MAX_WIDTH) return "phone";
  if (input.saveData === true) return "phone";
  if (typeof input.deviceMemory === "number" && input.deviceMemory <= BRETT_PHONE_MAX_MEMORY) {
    return "phone";
  }
  return "tv";
}

export interface BrettQualityStep {
  step: number;
  shadows: boolean;
  shadowMapSize: number;
  /** Anteil der Requisiten, der noch gezeichnet wird (1 = alle). */
  propFactor: number;
  note: string;
}

/** Reihenfolge des Sparens: erst Schatten, dann Requisiten. */
export const BRETT_QUALITY_LADDER: readonly BrettQualityStep[] = [
  { step: 0, shadows: false, shadowMapSize: 0, propFactor: 1, note: "volle Fassung, Schatten aus" },
  { step: 1, shadows: false, shadowMapSize: 0, propFactor: 1, note: "Schatten aus" },
  { step: 2, shadows: false, shadowMapSize: 0, propFactor: 0.6, note: "keine Schatten, Zusatzrequisiten aus" },
  { step: 3, shadows: false, shadowMapSize: 0, propFactor: 0.3, note: "nur Kernrequisiten, zwei Viertel, 0,75 Auflösung" },
];

export function brettQualityStep(profile: BrettProfile, step: number): BrettQualityStep {
  const last = BRETT_QUALITY_LADDER[BRETT_QUALITY_LADDER.length - 1];
  const chosen = BRETT_QUALITY_LADDER[Math.min(Math.max(step, 0), last.step)];
  if (profile === "phone") {
    return { ...chosen, shadows: false, shadowMapSize: 0 };
  }
  return chosen;
}

/** Ein Schritt mehr sparen, solange das Budget reißt und die Bildrate es zulässt. */
export function nextBrettQualityStep(
  step: number,
  input: { fps: number; drawCalls: number; triangles: number; budget: BrettBudget },
): number {
  const last = BRETT_QUALITY_LADDER[BRETT_QUALITY_LADDER.length - 1].step;
  if (step >= last) return last;
  const overBudget =
    input.drawCalls > input.budget.maxDrawCalls || input.triangles > input.budget.maxTriangles;
  // Unter 30 fps wird zuerst gespart, damit die Bildrate wieder über die Grenze kommt.
  const tooSlow = input.fps > 0 && input.fps < input.budget.minFps;
  // 0 fps heißt: noch kein Bild gemessen. Dann bleibt die Stufe stehen.
  if (!overBudget && !tooSlow && (input.fps <= 0 || input.fps >= input.budget.minFps)) return step;
  return step + 1;
}

/**
 * Darstellung des Bretts: 3D nur mit WebGL, sonst die 2D-Silhouette.
 * `null` heißt: die Prüfung läuft noch, bis dahin bleibt das Bild 2D.
 */
export function brettDarstellung(webgl: boolean | null): "pruefen" | "3d" | "2d" {
  if (webgl === true) return "3d";
  if (webgl === false) return "2d";
  return "pruefen";
}

/**
 * Umschaltung des Bretts: Das 2D-Brett bleibt Standard. Die 3D-Ansicht kommt
 * über `?ansicht=3d` oder die Konfiguration `NEXT_PUBLIC_FP_BRETT_3D=1`.
 */
export function brettViewFrom(
  requested: string | undefined,
  config: string | undefined,
): "2d" | "3d" {
  if (requested === "3d") return "3d";
  if (requested === "2d") return "2d";
  if (requested !== undefined) return "2d";
  return config === "1" || config === "3d" || config === "true" ? "3d" : "2d";
}
