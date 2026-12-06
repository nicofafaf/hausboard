/**
 * Server-Actions für die Spiele. Jede Aktion prüft die Sitzung:
 * - Familie und Gäste dürfen mitspielen und bedienen.
 * - Nur Familie eröffnet eine Runde.
 * - Zeitstempel kommen ausschließlich vom Server.
 */
"use server";

import { redirect } from "next/navigation";
import { getViewer } from "./auth";
import {
  answerQuiz,
  answerWerQuestion,
  askWerQuestion,
  guessWer,
  nextWerTerm,
  pressReaction,
  rollRallye,
} from "./games/engine";
import type { GameId, NewPlayer } from "./games/engine";
import {
  addPlayer,
  getRoom,
  mutateRoom,
  openRoom,
  restartGame,
  startGame,
} from "./games/runtime";

async function viewerPlayer(): Promise<NewPlayer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family") {
    return { id: `p:${viewer.personId}`, name: viewer.name, guest: false };
  }
  return { id: `g:${viewer.sessionId}`, name: "Gast", guest: true };
}

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createGameAction(formData: FormData): Promise<void> {
  const game = readField(formData, "game") as GameId;
  if (game !== "quiz" && game !== "reaktion" && game !== "werbinich" && game !== "rallye") {
    redirect("/spiele");
  }
  const me = await viewerPlayer();
  if (me.guest) redirect("/spiele");
  const room = openRoom(game, me);
  redirect(`/spiele/${room.game}/${room.code}`);
}

export async function joinGameAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code").replace(/\D/g, "").slice(0, 4);
  const room = getRoom(code);
  if (!room) redirect("/spiele?fehler=code");
  const name = me.guest ? readField(formData, "name").trim().slice(0, 20) || "Gast" : me.name;
  try {
    addPlayer(code, { ...me, name });
  } catch {
    // Runde läuft bereits oder voll – die Seite zeigt den Stand.
  }
  redirect(`/spiele/${room.game}/${code}`);
}

export async function startGameRoomAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const rounds = Number(readField(formData, "rounds"));
  try {
    startGame(code, me.id, Number.isFinite(rounds) ? { rounds } : {});
  } catch {
    // Nur die Gastgeber-Person startet; alles andere bleibt still.
  }
}

export async function restartGameRoomAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const rounds = Number(readField(formData, "rounds"));
  try {
    restartGame(code, me.id, Number.isFinite(rounds) ? { rounds } : {});
  } catch {
    // siehe oben
  }
}

export async function quizAnswerAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const choice = Number(readField(formData, "choice"));
  mutateRoom(code, (room) => {
    try {
      return answerQuiz(room, me.id, choice, Date.now());
    } catch {
      return room;
    }
  });
}

export async function reactionPressAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return pressReaction(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function werAskAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const text = readField(formData, "text");
  mutateRoom(code, (room) => {
    try {
      return askWerQuestion(room, me.id, text, Date.now());
    } catch {
      return room;
    }
  });
}

export async function werAnswerAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const answer = readField(formData, "answer") === "nein" ? "nein" : "ja";
  mutateRoom(code, (room) => {
    try {
      return answerWerQuestion(room, me.id, answer, Date.now());
    } catch {
      return room;
    }
  });
}

export async function werGuessAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const text = readField(formData, "text");
  mutateRoom(code, (room) => {
    try {
      return guessWer(room, me.id, text, Date.now());
    } catch {
      return room;
    }
  });
}

export async function rallyeRollAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      if (room.game !== "rallye") return room;
      return rollRallye(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function werNextAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return nextWerTerm(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}
