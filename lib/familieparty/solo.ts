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

/** Fertige Heilbronn-Spiele mit je einem echten Foto aus dem Repo. */
export const SOLO_GAMES: SoloGame[] = [
  {
    id: "zweirad-gang",
    image: "/images/wo-liegt-was/places/local-neckarsulm.jpg",
    alt: "Blick über Neckarsulm",
  },
  {
    id: "schleuse-waerter",
    image: "/images/wo-liegt-was/places/local-horkheim.jpg",
    alt: "Blick über Horkheim an der Schleuse",
  },
  {
    id: "glocken-takt",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick über Heilbronn",
  },
  {
    id: "boot-parcours",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Der Neckar bei Heilbronn",
  },
  {
    id: "turm-blick",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Aussicht über Heilbronn",
  },
  {
    id: "labor-mix",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Heilbronn am Neckar",
  },
  {
    id: "karte-03-merkfolge-kilianskirche",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Kilianskirche über Heilbronn",
  },
  {
    id: "karte-07-stadtgalerie-farbcode",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick über die Heilbronner Stadtgalerie",
  },
  {
    id: "karte-08-neckarsteg-pegel",
    image: "/images/wo-liegt-was/places/local-horkheim.jpg",
    alt: "Neckarsteg bei Horkheim",
  },
  {
    id: "karte-10-wartberg-hoehenblick",
    image: "/images/wo-liegt-was/places/local-neckarsulm.jpg",
    alt: "Blick zum Wartberg bei Neckarsulm",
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
