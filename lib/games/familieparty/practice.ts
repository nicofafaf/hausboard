/**
 * Übungsmodus: eigener Raum ohne Partie, Taler, Wertung oder Einfluss.
 *
 * Der Merker liegt pro Person und Gerät im lokalen Speicher. Die Funktionen
 * bekommen den Speicher übergeben, damit sie ohne Browser testbar bleiben.
 */
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  familyMinigameDescription,
  familyMinigameTitle,
} from "./minigames/framework";
import type { FamilyMinigameId } from "./minigames/types";

export const PRACTICE_STORAGE_PREFIX = "familieparty:uebung:gesehen";
export const PRACTICE_PLAYER_ID = "uebung";
export const PRACTICE_PLAYER_NAME = "Du";

export const PRACTICE_GOALS: Record<FamilyMinigameId, string> = {
  schleusenwaerter:
    "Ziel: Drei Schleusungen dosieren. Im echten Spiel gibt es pro Schleusung bis zu 2 Punkte, danach 8/5/3/2 Taler.",
  glockentakt:
    "Ziel: Sechzehn Glocken im Muster treffen. Im echten Spiel zählt jeder perfekte Schlag 1, jeder gute 0,5.",
  basstakt:
    "Ziel: Vierundzwanzig Schläge ruhig halten. Im echten Spiel zählt Tempodrift stärker als ein einzelner Fehler.",
  blitzduell:
    "Ziel: Auf das Signal warten und zuerst tippen. Im echten Spiel ist ein Fehlstart eine Niederlage; die Wertung ist 8/5/3/2, im Duell 8/2.",
  blindstopp:
    "Ziel: Bei fünf Sekunden stoppen, ohne Uhr. Im echten Spiel gewinnt die genaueste Schätzung 8 Taler, danach 5/3/2.",
  blitzreaktion: "Ziel: Schnell und sauber reagieren.",
  zahlenjagd: "Ziel: Die richtige Zahl finden.",
  merkfolge: "Ziel: Die Folge behalten.",
  schieber: "Ziel: Den Schieber genau setzen.",
  schaetzen: "Ziel: Die Menge gut schätzen.",
  sortieren: "Ziel: Die Reihenfolge treffen.",
  duelltipp: "Ziel: Den Ausgang richtig tippen.",
  gedaechtniswette: "Ziel: Die Symbole wiedererkennen.",
};

export interface PracticeGame {
  id: FamilyMinigameId;
  title: string;
  description: string;
  goal: string;
}

export const PRACTICE_GAMES: PracticeGame[] = FAMILY_MINIGAME_ACTIVE_IDS.map((id) => ({
  id,
  title: familyMinigameTitle(id),
  description: familyMinigameDescription(id),
  goal: PRACTICE_GOALS[id],
}));

export function practiceGame(id: string | null | undefined): PracticeGame {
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

export function practiceHref(
  gameId: FamilyMinigameId,
  view: "tv" | "pad" = "pad",
  playerId?: string | null,
): string {
  const params = new URLSearchParams({ spiel: gameId, ansicht: view });
  if (playerId) params.set("person", playerId);
  return `/familieparty/uebung?${params.toString()}`;
}
