/**
 * Gemeinsame Bausteine der sechs Katalogkarten aus Etappe 1.
 *
 * Die Karten teilen sich dieselbe Bauart wie `games.ts` und `flagship.ts`:
 * ein Modul kennt nur seinen Zustand und liefert getrennte TV- und
 * Handy-Sichten. Was alle sechs brauchen – Kopie, Zufallszugriff und die
 * beiden Grundsichten –, steht hier einmal statt sechsmal.
 */
import type {
  FamilyMinigameId,
  FamilyMinigameOption,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigameTvCell,
  FamilyMinigameTvPlayer,
  FamilyMinigameTvView,
} from "./types";

export function copy<T>(value: T): T {
  return structuredClone(value);
}

/** Ganzzahliger Zugriff, der auch bei `random() === 1` im Feld bleibt. */
export function pickOne<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)))];
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const values = [...items];
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

export function cardTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  headline: string,
  instruction: string,
  detail: string | null,
  cells: FamilyMinigameTvCell[],
  columns: number,
  players: FamilyMinigameTvPlayer[],
): FamilyMinigameTvView {
  return {
    gameId,
    phase,
    kicker: "FamilieParty · Minispiel",
    headline,
    instruction,
    detail,
    cells,
    columns,
    players,
    footer: null,
    solution: null,
  };
}

export function cardPhone(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  title: string,
  instruction: string,
  mode: FamilyMinigamePhoneTask["mode"],
  options: Partial<FamilyMinigamePhoneTask> = {},
): FamilyMinigamePhoneTask {
  return {
    gameId,
    phase,
    title,
    instruction,
    detail: null,
    mode,
    disabled: phase !== "task",
    submitted: false,
    status: phase === "countdown" ? "Gleich geht es los." : "",
    ...options,
  };
}

/** Beschriftetes Raster für Karten, die Felder nummerieren (A1 … E4). */
export function fieldLabels(columns: number, rows: number): FamilyMinigameOption[] {
  const labels: FamilyMinigameOption[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      labels.push({
        id: String(row * columns + column),
        label: `${String.fromCharCode(65 + row)}${column + 1}`,
      });
    }
  }
  return labels;
}
