export type Haus3dMode = "3d" | "strip";

/** Gemerkte Wahl des Umschalters 3D / Räume-Streifen. */
export const HAUS3D_MODE_KEY = "hausboard_haus3d_mode";

export interface Haus3dCapability {
  width: number;
  height?: number;
  webgl: boolean;
  cores: number | null;
  memory: number | null;
  renderer: string | null;
}

/**
 * Kleine Fläche oder schwache Grafik: dann ist der Räume-Streifen die ruhige
 * Voreinstellung. Die Wahl des Nutzers geht immer vor.
 */
export function prefersStrip(capability: Haus3dCapability): boolean {
  if (!capability.webgl) return true;
  if (capability.width < 900) return true;
  if (capability.height !== undefined && capability.height < 760) return true;
  if (capability.cores !== null && capability.cores <= 2) return true;
  if (capability.memory !== null && capability.memory <= 2) return true;
  const software = /swiftshader|llvmpipe|software/i.test(capability.renderer ?? "");
  if (software && capability.cores !== null && capability.cores <= 4 && (capability.memory === null || capability.memory <= 4)) {
    return true;
  }
  return false;
}

/** Gemerkte Wahl auflösen; ohne Wahl entscheidet die erkannte Lage. */
export function resolveHaus3dMode(stored: string | null | undefined, autoStrip: boolean): Haus3dMode {
  if (stored === "3d" || stored === "strip") return stored;
  return autoStrip ? "strip" : "3d";
}
