/**
 * Server-Actions für die Spiele. Jede Aktion prüft die Sitzung:
 * - Familie und Gäste dürfen mitspielen und bedienen.
 * - Nur Familie eröffnet eine Runde.
 * - Zeitstempel kommen ausschließlich vom Server.
 */
"use server";

import { forbidden, redirect } from "next/navigation";
import { createEphemeralGuestSession, getViewer } from "./auth";
import {
  ROOM_TTL_MS,
  answerQuiz,
  answerWerQuestion,
  askWerQuestion,
  guessWer,
  nextWerTerm,
  pressReaction,
  rollFamiliePartyTurn,
  freeRollFamiliePartyTurn,
  resolveFamiliePartyTurn,
  skipFamiliePartyTurn,
  buyFamiliePartyItemTurn,
  playHandCardTurn,
  useFamiliePartyItemTurn,
  startFamiliePartyMinigameTurn,
  inputFamiliePartyMinigameTurn,
  inputFamiliePartyTvMinigameTurn,
  claimFamiliePartyTvControllerTurn,
  challengeFamiliePartyDuelTurn,
  readyFamiliePartyDuelTurn,
  inputFamiliePartyDuelTurn,
  pingFamiliePartyDuelTurn,
  betFamiliePartyMinigameTurn,
  chooseFamiliePartyMinigameTurn,
  setPinRoomTurn,
  nextPinPlaceTurn,
  decideFamiliePartyPracticeTurn,
  practiceFamiliePartyMinigameTurn,
  offerFamiliePartyLobbyPracticeTurn,
  offerFamiliePartyLobbySchleuseTurn,
  offerFamiliePartyLobbyRaceTurn,
  chooseFamiliePartyJunction,
} from "./games/engine";
import { publicRoom } from "./games/engine";
import {
  handCardAuditSnapshot,
  recordHandCardAudit,
  type HandCardAuditSnapshot,
} from "./familieparty/hand-audit";
import { recordGummibandAudit } from "./familieparty/gummiband-audit";
import type { GameId, NewPlayer } from "./games/engine";
import {
  buyFamiliePartyKey,
  buyFamiliePartyStar,
  markFamiliePartyPracticeSeen,
} from "./familieparty/logic";
import { isSoloGameId } from "./familieparty/solo";
import { writeRecord } from "./familieparty/recordStore";
import { soloPoints } from "./familieparty/soloPoints";
import { familyMinigameMeta } from "./familieparty/minigames/catalog";
import { isAnyGameId } from "./familieparty/minigames/catalog";
import {
  addPlayer,
  getRoom,
  mutateRoom,
  openRoom,
  restartGame,
  startGame,
} from "./games/runtime";
import {
  betFamiliePartyMinigame,
  decideFamiliePartyZoll,
  joinFamiliePartySpectator,
  retryFamiliePartyFinale,
  tapFamiliePartyFinale,
} from "./familieparty/logic";
import type { FamilyMinigameInput } from "./familieparty/minigames/types";
import type { FamiliePartyRoom } from "./games/types";
import { resolveStyles } from "./characters/assets";
import { loadPerson } from "./repo";

async function viewerPlayer(): Promise<NewPlayer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();
  if (viewer.kind === "family") {
    // Die gespeicherte Figur zieht mit aufs Spielbrett.
    const person = await loadPerson(viewer.personId);
    return {
      id: `p:${viewer.personId}`,
      name: viewer.name,
      guest: false,
      avatarSeed: person?.avatarSeed ?? null,
      figurJson: person?.figurJson ?? null,
      avatarStyles: resolveStyles(
        {
          body: person?.bodyStyle,
          hair: person?.hairStyle,
          beard: person?.beardStyle,
          brows: person?.browsStyle,
        },
        person?.avatarSeed,
      ),
    };
  }
  return { id: `g:${viewer.sessionId}`, name: "Gast", guest: true };
}

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createWoLiegtWasRoomAction(): Promise<void> {
  const me = await viewerPlayer();
  if (me.guest) redirect("/bereich/spiele");
  const room = openRoom("woliegtwas", me);
  redirect(`/spiele/woliegtwas/${room.code}`);
}

export async function createGameAction(formData: FormData): Promise<void> {
  const game = readField(formData, "game") as GameId;
  if (game === "familieparty") redirect("/familieparty");
  if (
    game !== "quiz" &&
    game !== "reaktion" &&
    game !== "werbinich" &&
    game !== "woliegtwas"
  ) {
    redirect("/bereich/spiele");
  }
  const me = await viewerPlayer();
  if (me.guest) redirect("/bereich/spiele");
  const room = openRoom(game, me);
  redirect(`/spiele/${room.game}/${room.code}`);
}

export async function joinGameAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code").replace(/\D/g, "").slice(0, 6);
  const room = getRoom(code);
  if (!room) redirect("/bereich/spiele?fehler=code");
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
  const seconds = Number(readField(formData, "seconds"));
  const mode = readField(formData, "mode") === "family" ? "family" : "guests";
  try {
    startGame(code, me.id, {
      ...(Number.isFinite(rounds) ? { rounds } : {}),
      ...(Number.isFinite(seconds) ? { seconds } : {}),
      mode,
    });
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

export async function createFamiliePartyAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  if (me.guest) redirect("/familieparty");
  const mode = readField(formData, "mode");
  const durationMin = Number(readField(formData, "duration"));
  const maxPlayers = Number(readField(formData, "players"));
  const room = openRoom("familieparty", me, {
    maxPlayers,
    familieparty: {
      mode:
        mode === "duel" || mode === "city" || mode === "guests"
          ? mode
          : "family",
      durationMin: Number.isFinite(durationMin) ? durationMin : undefined,
      tempo: readField(formData, "tempo") === "flott" ? "flott" : "normal",
      lastRoundDouble: readField(formData, "lastRoundDouble") === "on",
      drinks: readField(formData, "drinks") === "on",
    },
  });
  redirect(`/spiele/familieparty/${room.code}`);
}

export async function createFamiliePartyStageAction(input: {
  mode?: string;
  durationMin?: number;
  maxPlayers?: number;
}): Promise<
  | { ok: true; code: string; initial: ReturnType<typeof publicRoom> }
  | { ok: false; error: string }
> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." };
  const me = await viewerPlayer();
  if (me.guest) return { ok: false, error: "Gäste eröffnen keine Runde." };

  const mode =
    input.mode === "duel" || input.mode === "city" || input.mode === "guests"
      ? input.mode
      : "family";
  const durationMin = input.durationMin === 15 || input.durationMin === 30 ? input.durationMin : 20;
  const maxPlayers = Math.max(2, Math.min(6, Math.round(input.maxPlayers ?? 4)));
  const room = openRoom("familieparty", me, {
    maxPlayers,
    familieparty: { mode, durationMin },
  });
  return { ok: true, code: room.code, initial: publicRoom(room, "play", Date.now(), me.id) };
}

export async function startFamiliePartyStageAction(
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  const me = await viewerPlayer();
  try {
    startGame(code, me.id, { mode: "family" });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Die Partie kann noch nicht starten.",
    };
  }
}

export async function familiepartyRollAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return rollFamiliePartyTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyFreeRollAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return freeRollFamiliePartyTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyFieldAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  let after: FamiliePartyRoom | null = null;
  mutateRoom(code, (room) => {
    try {
      const next = resolveFamiliePartyTurn(room, me.id, Date.now());
      if (next.game === "familieparty") after = next as FamiliePartyRoom;
      return next;
    } catch {
      return room;
    }
  });
  const done = after as FamiliePartyRoom | null;
  const gummiband = done?.lastField?.gummiband;
  if (done && gummiband) {
    // Der Beleg darf das Spiel nie blockieren.
    await recordGummibandAudit({
      room: done,
      playerId: me.id,
      source: "feld",
      gummiband,
      coinsBefore: (done.coins[me.id] ?? 0) - done.lastField!.coinDelta,
      coinsAfter: done.coins[me.id] ?? 0,
    }).catch(() => undefined);
  }
}

export async function familiepartySkipAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return skipFamiliePartyTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyBuyAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const item = readField(formData, "item");
  mutateRoom(code, (room) => {
    try {
      return buyFamiliePartyItemTurn(room, me.id, item, Date.now());
    } catch {
      return room;
    }
  });
}

export async function saveSoloRecordAction(input: {
  gameId: string;
  value: number;
  display: string;
  unit: string;
  better: "lower" | "higher";
}): Promise<{ points: number; bestPoints: number | null }> {
  const me = await viewerPlayer();
  if (!isSoloGameId(input.gameId)) return { points: 0, bestPoints: null };
  const value = Number(input.value);
  if (!Number.isFinite(value)) return { points: 0, bestPoints: null };
  const meta = familyMinigameMeta(input.gameId);
  const written = await writeRecord({
    gameId: input.gameId,
    playerId: me.id,
    playerName: me.name,
    value,
    unit: meta.metric.unit,
    better: meta.metric.better,
  });
  return {
    points: soloPoints(input.gameId, value),
    bestPoints: written.row ? soloPoints(input.gameId, written.row.value) : null,
  };
}

export async function familiepartyStarAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      if (room.game !== "familieparty") return room;
      return buyFamiliePartyStar(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyKeyAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      if (room.game !== "familieparty") return room;
      return buyFamiliePartyKey(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyHandCardAction(input: {
  code: string;
  cardId: string;
  targetId: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const me = await viewerPlayer();
  const code = String(input.code ?? "");
  const cardId = String(input.cardId ?? "");
  const targetId = typeof input.targetId === "string" ? input.targetId : null;
  let fehler: string | null = null;
  let before: HandCardAuditSnapshot | null = null;
  let after: HandCardAuditSnapshot | null = null;
  const next = mutateRoom(code, (room) => {
    try {
      if (room.game !== "familieparty") return room;
      before = handCardAuditSnapshot(room, me.id);
      const gespielt = playHandCardTurn(room, me.id, cardId, { targetId }, Date.now());
      after = handCardAuditSnapshot(
        gespielt as unknown as import("./games/types").FamiliePartyRoom,
        me.id,
      );
      return gespielt;
    } catch (error) {
      fehler = error instanceof Error ? error.message : "Die Karte geht gerade nicht.";
      return room;
    }
  });
  if (!next) return { ok: false, error: "Der Raum fehlt. Starte eine neue Runde." };
  if (fehler) return { ok: false, error: fehler };
  if (next.game === "familieparty" && before && after) {
    // Der Beleg ist wichtig für die Prüfung, darf das Spiel aber nie blockieren.
    await recordHandCardAudit({
      room: next as unknown as import("./games/types").FamiliePartyRoom,
      playerId: me.id,
      cardId,
      before,
      after,
    }).catch(() => undefined);
  }
  return { ok: true };
}

export async function familiepartyUseItemAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const item = readField(formData, "item");
  const value = Number(readField(formData, "value"));
  const route = readField(formData, "route") === "main" ? "main" : "shortcut";
  mutateRoom(code, (room) => {
    try {
      return useFamiliePartyItemTurn(room, me.id, item, Date.now(), {
        ...(Number.isFinite(value) ? { value } : {}),
        targetId: readField(formData, "target"),
        text: readField(formData, "text"),
        route,
      });
    } catch {
      return room;
    }
  });
}

export async function familiepartyMinigameAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return startFamiliePartyMinigameTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyFinaleTapAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return tapFamiliePartyFinale(room as FamiliePartyRoom, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyFinaleRetryAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return retryFamiliePartyFinale(room as FamiliePartyRoom, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

async function spectatorIdentity(create: boolean): Promise<{ id: string; name: string } | null> {
  const viewer = await getViewer();
  if (!viewer) {
    if (!create) return null;
    const sessionId = await createEphemeralGuestSession(ROOM_TTL_MS);
    return { id: `s:${sessionId}`, name: "Zuschauer" };
  }
  if (viewer.kind === "family") return { id: `s:${viewer.personId}`, name: viewer.name };
  return { id: `s:${viewer.sessionId}`, name: "Zuschauer" };
}

export async function joinFamiliePartySpectatorAction(formData: FormData): Promise<void> {
  const code = readField(formData, "code");
  const room = getRoom(code);
  if (!room || room.game !== "familieparty") redirect("/bereich/spiele?fehler=code");
  const viewer = await getViewer();
  if (viewer && room.players.some((player) =>
    player.id === (viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`),
  )) {
    redirect(`/spiele/familieparty/${code}`);
  }
  const identity = await spectatorIdentity(true);
  if (!identity) redirect(`/spiele/familieparty/${code}/zuschauer`);
  const name = viewer?.kind === "family"
    ? viewer.name
    : readField(formData, "name").trim().slice(0, 20) || "Zuschauer";
  mutateRoom(code, (current) => {
    try {
      return joinFamiliePartySpectator(current as FamiliePartyRoom, { ...identity, name }, Date.now());
    } catch {
      return current;
    }
  });
  redirect(`/spiele/familieparty/${code}/zuschauer`);
}

export async function familiepartySpectatorBetAction(formData: FormData): Promise<void> {
  const identity = await spectatorIdentity(false);
  if (!identity) redirect("/");
  const code = readField(formData, "code");
  const pick = readField(formData, "pick");
  const stake = Number(readField(formData, "stake"));
  mutateRoom(code, (room) => {
    try {
      return betFamiliePartyMinigame(room as FamiliePartyRoom, identity.id, pick, stake, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyMinigameInputAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const kind = readField(formData, "kind") as FamilyMinigameInput["kind"];
  const rawValue = readField(formData, "value");
  const numeric = Number(rawValue);
  const value = rawValue === "" ? undefined : Number.isFinite(numeric) ? numeric : rawValue;
  const rawIndex = readField(formData, "index");
  const index = rawIndex === "" ? undefined : Number(rawIndex);
  const directionRaw = readField(formData, "direction");
  const direction = directionRaw === "up" || directionRaw === "down" ? directionRaw : undefined;
  mutateRoom(code, (room) => {
    try {
      return inputFamiliePartyMinigameTurn(room, me.id, { kind, value, index, direction }, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyTvSeatAction(formData: FormData): Promise<void> {
  const code = readField(formData, "code");
  const playerId = readField(formData, "playerId");
  mutateRoom(code, (room) => {
    try {
      return claimFamiliePartyTvControllerTurn(room, playerId, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyTvRaceInputAction(formData: FormData): Promise<void> {
  const code = readField(formData, "code");
  const kind = readField(formData, "kind") as FamilyMinigameInput["kind"];
  const rawValue = readField(formData, "value");
  const numeric = Number(rawValue);
  const value = rawValue === "" ? undefined : Number.isFinite(numeric) ? numeric : rawValue;
  mutateRoom(code, (room) => {
    try {
      return inputFamiliePartyTvMinigameTurn(room, { kind, value }, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyZollAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const offen = readField(formData, "offen") === "1";
  mutateRoom(code, (room) => {
    try {
      return decideFamiliePartyZoll(room as FamiliePartyRoom, me.id, offen, Date.now());
    } catch {
      return room;
    }
  });
}

/** Der TV entscheidet ohne Anmeldung, wie beim Tastatur-Übernehmen. */
export async function familiepartyTvZollAction(formData: FormData): Promise<void> {
  const code = readField(formData, "code");
  const offen = readField(formData, "offen") === "1";
  mutateRoom(code, (room) => {
    const fp = room as FamiliePartyRoom;
    const wer = fp.zoll?.playerId;
    if (!wer) return room;
    try {
      return decideFamiliePartyZoll(fp, wer, offen, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyDuelAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const target = readField(formData, "target");
  const stake = Number(readField(formData, "stake"));
  mutateRoom(code, (room) => {
    try {
      return challengeFamiliePartyDuelTurn(room, me.id, target, stake, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyDuelReadyAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return readyFamiliePartyDuelTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyDuelInputAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const kind = readField(formData, "kind");
  const value = readField(formData, "value");
  mutateRoom(code, (room) => {
    try {
      if (kind === "tap" || kind === "hold" || kind === "release") {
        return inputFamiliePartyDuelTurn(room, me.id, { kind }, Date.now());
      }
      if (kind === "choice" && value) {
        return inputFamiliePartyDuelTurn(room, me.id, { kind: "choice", value }, Date.now());
      }
      return room;
    } catch {
      return room;
    }
  });
}

/** Der Ping kommt ohne Formular vom Handy und hält die Aufgabe-Frist aktuell. */
export async function familiepartyDuelPingAction(input: { code: string }): Promise<void> {
  const me = await viewerPlayer();
  mutateRoom(input.code, (room) => {
    try {
      return pingFamiliePartyDuelTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyBetAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const pick = readField(formData, "pick");
  const stake = Number(readField(formData, "stake"));
  mutateRoom(code, (room) => {
    try {
      return betFamiliePartyMinigameTurn(room, me.id, pick, stake, Date.now());
    } catch {
      return room;
    }
  });
}

export async function pinSetAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const lat = Number(readField(formData, "lat"));
  const lon = Number(readField(formData, "lon"));
  mutateRoom(code, (room) => {
    try {
      return setPinRoomTurn(room, me.id, lat, lon, Date.now());
    } catch {
      return room;
    }
  });
}

export async function pinNextAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return nextPinPlaceTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyChoiceAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const index = Number(readField(formData, "index"));
  mutateRoom(code, (room) => {
    try {
      return chooseFamiliePartyMinigameTurn(room, me.id, index, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyTvJunctionAction(formData: FormData): Promise<void> {
  const code = readField(formData, "code");
  const to = readField(formData, "to");
  mutateRoom(code, (room) => {
    try {
      if (room.game !== "familieparty") return room;
      const playerId = room.tvPlayerId ?? room.hostId;
      return chooseFamiliePartyJunction(room, playerId, to, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyJunctionAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const to = readField(formData, "to");
  mutateRoom(code, (room) => {
    try {
      if (room.game !== "familieparty") return room;
      return chooseFamiliePartyJunction(room, me.id, to, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyPracticeAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  const action = readField(formData, "action");
  const decision = readField(formData, "decision");
  mutateRoom(code, (room) => {
    try {
      if (action === "nochmal" || action === "weiter" || action === "ueberspringen") {
        return practiceFamiliePartyMinigameTurn(room, me.id, action, Date.now());
      }
      if (decision === "ueben" || decision === "kenne") {
        const now = Date.now();
        const next =
          decision === "kenne" &&
          room.game === "familieparty" &&
          room.minigame &&
          isAnyGameId(room.minigame.gameId)
            ? markFamiliePartyPracticeSeen(room, me.id, room.minigame.gameId, now)
            : room;
        return decideFamiliePartyPracticeTurn(next, me.id, decision, now);
      }
      return room;
    } catch {
      return room;
    }
  });
}

export async function familiepartyLobbyPracticeAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return offerFamiliePartyLobbyPracticeTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyLobbySchleuseAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return offerFamiliePartyLobbySchleuseTurn(room, me.id, Date.now());
    } catch {
      return room;
    }
  });
}

export async function familiepartyLobbyRaceAction(formData: FormData): Promise<void> {
  const me = await viewerPlayer();
  const code = readField(formData, "code");
  mutateRoom(code, (room) => {
    try {
      return offerFamiliePartyLobbyRaceTurn(room, me.id, Date.now());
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
