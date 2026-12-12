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
    id: "karte-01-hafen-blitz",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick über den Hafen bei Heilbronn",
  },
  {
    id: "karte-02-zahlenjagd-campus",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick über den Campus bei Heilbronn",
  },
  {
    id: "karte-03-merkfolge-kilianskirche",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Kilianskirche über Heilbronn",
  },
  {
    id: "karte-04-neckarturm-wie-weit",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Neckarturm über Heilbronn",
  },
  {
    id: "karte-05-altstadt-wo-war-das",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick in die Heilbronner Altstadt",
  },
  {
    id: "karte-06-rathaus-sortieren",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Rathaus in Heilbronn",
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
    id: "karte-09-deutschhof-was-passt-nicht",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Deutschhof in Heilbronn",
  },
  {
    id: "karte-10-wartberg-hoehenblick",
    image: "/images/wo-liegt-was/places/local-neckarsulm.jpg",
    alt: "Blick zum Wartberg bei Neckarsulm",
  },
  {
    id: "karte-11-theresienwiese-lueckenlauf",
    image: "/images/wo-liegt-was/places/local-heilbronn.jpg",
    alt: "Blick über Heilbronn",
  },
  {
    id: "karte-12-schleuse-torpuzzle",
    image: "/images/wo-liegt-was/places/local-horkheim.jpg",
    alt: "Schleuse bei Horkheim",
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
