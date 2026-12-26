import type { Viewer } from "@/lib/access";

/**
 * Kennung einer Person für Activity-Räume – dieselbe Form wie in den übrigen
 * Spielen: Familie `p:<id>`, Gäste `g:<sessionId>`. TV-Geräte spielen nicht mit.
 */
export function activityPlayerIdForViewer(viewer: Viewer | null): string | null {
  if (!viewer) return null;
  if (viewer.kind === "family") {
    if (viewer.role === "TV") return null;
    return `p:${viewer.personId}`;
  }
  return `g:${viewer.sessionId}`;
}

export function activityNameForViewer(viewer: Viewer): string {
  return viewer.kind === "family" ? viewer.name : "Gast";
}
