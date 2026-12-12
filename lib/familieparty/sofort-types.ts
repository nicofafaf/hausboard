import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameTvView,
} from "./minigames/types";

/** Ein kurzer Durchgang ohne Partie: nur ein Minispiel, kein Brett, keine Taler. */
export interface SofortPlayer extends FamilyMinigamePlayer {
  guest: boolean;
}

export type SofortStatus = "lobby" | "countdown" | "task" | "result";

export interface SofortResultRow {
  playerId: string;
  name: string;
  label: string;
  score: number;
}

export interface SofortPublic {
  code: string;
  gameId: FamilyMinigameId;
  title: string;
  status: SofortStatus;
  players: SofortPlayer[];
  countdownEndsAt: number | null;
  endsAt: number | null;
  tv: FamilyMinigameTvView | null;
  phone: FamilyMinigamePhoneTask | null;
  result: {
    rows: SofortResultRow[];
    winnerNames: string[];
    tiedTop: boolean;
    solution: string | null;
  } | null;
}

export interface SofortRoom {
  code: string;
  token: string;
  gameId: FamilyMinigameId;
  players: SofortPlayer[];
  run: import("./minigames/types").FamilyMinigameRun | null;
  evaluation: FamilyMinigameEvaluation | null;
  createdAt: number;
  updatedAt: number;
}
