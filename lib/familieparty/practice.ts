/**
 * Merker für das Übungsangebot: pro Person und Gerät, nicht pro Raum. Die
 * Übungsrunde selbst lebt im normalen Minispiel-Zustand.
 */
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  familyMinigameDescription,
  familyMinigameTitle,
} from "./minigames/framework";
import { familyMinigameMeta } from "./minigames/catalog";
import type { FamilyMinigameId } from "./minigames/types";

export const PRACTICE_STORAGE_PREFIX = "familieparty:uebung:gesehen";

export const PRACTICE_GOALS = Object.fromEntries(
  FAMILY_MINIGAME_ACTIVE_IDS.map((id) => [id, familyMinigameMeta(id).goal]),
) as Partial<Record<FamilyMinigameId, string>>;

export interface PracticeGame {
  id: FamilyMinigameId;
  title: string;
  description: string;
  goal: string;
  form: ReturnType<typeof familyMinigameMeta>["form"];
  metric: ReturnType<typeof familyMinigameMeta>["metric"];
}

export const PRACTICE_GAMES: PracticeGame[] = FAMILY_MINIGAME_ACTIVE_IDS.map((id) => ({
  id,
  title: familyMinigameTitle(id),
  description: familyMinigameDescription(id),
  goal: familyMinigameMeta(id).goal,
  form: familyMinigameMeta(id).form,
  metric: familyMinigameMeta(id).metric,
}));

export function practiceGame(id: FamilyMinigameId): PracticeGame {
  return PRACTICE_GAMES.find((game) => game.id === id) ?? PRACTICE_GAMES[0];
}

export function practiceStorageKey(gameId: FamilyMinigameId, playerId?: string | null): string {
  return `${PRACTICE_STORAGE_PREFIX}:${playerId || "geraet"}:${gameId}`;
}

type ReadableStorage = { getItem(key: string): string | null };

export function readPracticeSeen(
  storage: ReadableStorage | null | undefined,
  gameId: FamilyMinigameId,
  playerId?: string | null,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(practiceStorageKey(gameId, playerId)) === "1";
  } catch {
    return false;
  }
}

type WritableStorage = ReadableStorage & { setItem(key: string, value: string): void };

export function markPracticeSeen(
  storage: WritableStorage | null | undefined,
  gameId: FamilyMinigameId,
  playerId?: string | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(practiceStorageKey(gameId, playerId), "1");
  } catch {
    // Privater Modus oder voller Speicher: Übung bleibt trotzdem möglich.
  }
}
