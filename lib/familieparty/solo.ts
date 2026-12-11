/**
 * Einzelspiel: ein Minispiel ohne Partie, ohne Punkte und ohne Lobby.
 * Der Lauf nutzt denselben Rahmen wie die Partie, nur mit einer Person.
 */
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigameModule,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./minigames/framework";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
} from "./minigames/types";

export interface SoloGame {
  id: FamilyMinigameId;
  image: string;
  alt: string;
}

/** Die fünf Flaggschiffe mit je einem echten Foto aus dem Repo. */
export const SOLO_GAMES: SoloGame[] = [
  {
    id: "schleusenwaerter",
    image: "/images/wo-liegt-was/places/dach-stuttgart.jpg",
    alt: "Blick über Stuttgart am Abend",
  },
  {
    id: "glockentakt",
    image: "/images/wo-liegt-was/places/dach-heidelberg.jpg",
    alt: "Blick über Heidelberg am Abend",
  },
  {
    id: "basstakt",
    image: "/images/wo-liegt-was/places/dach-freiburg.jpg",
    alt: "Blick über Freiburg am Abend",
  },
  {
    id: "blitzduell",
    image: "/images/wo-liegt-was/places/dach-munich.jpg",
    alt: "Blick über München am Abend",
  },
  {
    id: "blindstopp",
    image: "/images/wo-liegt-was/places/dach-nuremberg.jpg",
    alt: "Blick über Nürnberg am Abend",
  },
];

/** Der Üben-Knopf im Ergebnis führt direkt in die Übungsrunde am TV. */
export const SOLO_PRACTICE_HREF = "/familieparty/spiel?szene=modus&uebung=1";

export function isSoloGameId(id: string): id is FamilyMinigameId {
  return SOLO_GAMES.some((game) => game.id === id);
}

export function soloGame(id: FamilyMinigameId): SoloGame | null {
  return SOLO_GAMES.find((game) => game.id === id) ?? null;
}

/**
 * Startet den Lauf so, dass das Wetten schon vorbei ist: 3 Sekunden Countdown,
 * dann die Aufgabe. Kein eigener Raum, kein Beitritt.
 */
export function startSoloRun(
  gameId: FamilyMinigameId,
  player: FamilyMinigamePlayer,
  now: number,
  random: () => number = Math.random,
): FamilyMinigameRun {
  const started = startFamilyMinigameRun(gameId, [player], now - 5_000, random, 1, {
    mode: "ffa",
  });
  return started.run;
}

export function soloInput(
  run: FamilyMinigameRun,
  playerId: string,
  input: FamilyMinigameInput,
  at: number,
): FamilyMinigameRun {
  return applyFamilyMinigameInput(run, playerId, input, at);
}

export function soloEvaluate(run: FamilyMinigameRun, now: number): FamilyMinigameEvaluation {
  return evaluateFamilyMinigame(run, now);
}

export function soloTv(
  run: FamilyMinigameRun,
  now: number,
  result: FamilyMinigameEvaluation | null = null,
) {
  return familyMinigameTv(run, now, result);
}

export function soloPhone(
  run: FamilyMinigameRun,
  playerId: string,
  now: number,
  result: FamilyMinigameEvaluation | null = null,
) {
  return familyMinigamePhone(run, playerId, now, result);
}

export function soloDurationMs(gameId: FamilyMinigameId): number {
  return familyMinigameModule(gameId).durationMs;
}
