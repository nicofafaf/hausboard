/**
 * Tasten am TV: reine Zuordnung vom Tastendruck zur Aktion.
 * Seiten mit eigenem Steuerkreuz (Haus, Bühne, Wochenzug) und Karussells
 * (`stage__track`) behalten ihre Pfeiltasten; überall sonst bewegen Pfeile
 * den Fokus und PageUp/PageDown scrollen lange Seiten.
 */
export type TvKeyAction = "next" | "prev" | "pageDown" | "pageUp" | "back" | "none";

export interface TvKeyContext {
  /** Seite bedient die Pfeile selbst (`.tv-root`, `.tvb`, `.tvzug`). */
  ownKeys?: boolean;
  /** Fokus liegt in einem Karussell oder Wisch-Bereich. */
  inCarousel?: boolean;
  /** Eingabefeld: Tasten gehören dem Feld. */
  inField?: boolean;
}

export function tvKeyAction(key: string, context: TvKeyContext = {}): TvKeyAction {
  if (context.inField) return "none";
  if (key === "PageDown") return "pageDown";
  if (key === "PageUp") return "pageUp";
  if (key === "Escape" || key === "Backspace") return context.ownKeys ? "none" : "back";
  if (key === "ArrowRight" || key === "ArrowDown") {
    return context.ownKeys || context.inCarousel ? "none" : "next";
  }
  if (key === "ArrowLeft" || key === "ArrowUp") {
    return context.ownKeys || context.inCarousel ? "none" : "prev";
  }
  return "none";
}

/** Nächster Fokusplatz: läuft an den Enden um, wie am TV gewohnt. */
export function nextFocusIndex(current: number, count: number, forward: boolean): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return forward ? 0 : count - 1;
  return (current + (forward ? 1 : -1) + count) % count;
}

/** Scrollschritt für PageUp/PageDown: fast eine Bildschirmhöhe. */
export function pageScrollDelta(viewportHeight: number, forward: boolean): number {
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 720;
  return Math.round(height * 0.8) * (forward ? 1 : -1);
}
