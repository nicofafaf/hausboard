/**
 * TV-Fokusmodell: Jeder Bildschirm hat genau eine Fokusreihenfolge. Die
 * Reihenfolge ist die sichtbare Lesereihenfolge (DOM), damit dieselbe Regel
 * für Lobby, Stadtkarte, Minigame und Finale gilt. Pfeiltasten bewegen,
 * Enter löst die übliche Aktion aus, Escape gibt den Fokus an die Bühne zurück.
 */
export type TvFocusKey =
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "Home"
  | "End"
  | "Enter"
  | "Escape";

/** Nächster Index in einer Fokusreihenfolge; null heißt: Taste bewegt nicht. */
export function focusStep(count: number, current: number, key: string): number | null {
  if (count <= 0) return null;
  const safe = current >= 0 && current < count ? current : -1;
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return safe < 0 ? 0 : (safe + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return safe < 0 ? count - 1 : (safe - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export const TV_FOCUS_HELP = "Pfeiltasten bewegen, Enter wählt, Escape zurück." as const;
