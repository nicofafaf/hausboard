import type { CharacterStyles } from "@/lib/characters/assets";
/**
 * Spiele-Engine: reine Funktionen auf einem Raum-Objekt. Kein Netzwerk, keine
 * Timer, keine Datenbank – dadurch testbar und ohne Nebenwirkungen.
 *
 * Der Server misst alle Zeitstempel (`now`), nie der Browser. Räume leben nur
 * im Speicher und verschwinden mit dem Prozess bzw. nach zwei Stunden.
 */
import quizData from "../../data/quiz.json";
import werData from "../../data/werbinich.json";
import type {
  Audience,
  FamiliePartyDuel,
  FamiliePartyItemDefinition,
  FamiliePartyKeys,
  FamiliePartyMinigame,
  FamiliePartyRoom,
  GameId,
  GamePlayer,
  LogLine,
  QuizQuestion,
  QuizRoom,
  ReactionRoom,
  Room,
  HausrallyeRoom,
  WoLiegtWasRoom,
  WerRoom,
  WerTerm,
} from "./types";
import { GAMES } from "./types";
import { familyPracticeSeen } from "./familieparty/practice-seen";
import {
  RALLYE_DEFAULT_ROUNDS,
  RALLYE_MAX_PLAYERS,
  rallyeRanking,
  startRallye,
} from "./rallye/logic";
import { RALLYE_TILES } from "./rallye/board";
import { advanceRallye, clampRounds, rallyeMinigameInput } from "./rallye/logic";
import {
  MINIGAME_ANNOUNCE_MS,
  MINIGAME_RESULT_MS,
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  minigameAnzeige,
  minigameAuftrag,
  minigameDetail,
  minigameReihe,
  minigameTitle,
  pickMinigame,
  pointsForResult,
  type MinigameId,
  type MinigameAnzeigeRow,
  type MinigameInput,
  type MinigameResult,
  type MinigameRun,
} from "./rallye/minigames/framework";
import {
  SPIELABEND_DISCIPLINES,
  advanceSpielabend,
  restartSpielabend,
  spielabendDisziplin,
  spielabendDisziplinTitel,
  spielabendRanking,
  startSpielabend,
} from "./spielabend/logic";
import { joinCodeFor, joinFensterEnde } from "./spielabend/join";
import {
  advanceHausrallye,
  hausrallyeRanking,
  hausrallyeWinnerNames,
  restartHausrallye,
  skipHausrallye,
  startHausrallye,
  submitHausrallyeAnswer,
} from "./hausrallye/logic";
import { HAUSRALLYE_ROUNDS, stationById } from "./hausrallye/stations";
import {
  FAMILIE_PARTY_START_COINS,
  advanceFamilieParty,
  betFamiliePartyMinigame,
  buyFamiliePartyItem,
  challengeFamiliePartyDuel,
  emptyFamiliePartyKeys,
  ensureFamiliePartyPlayer,
  familiePartyOdds,
  familiePartyFinaleRanking,
  familiePartySpectatorCode,
  familiePartyShopLockReason,
  openFamiliePartyMinigame,
  inputFamiliePartyMinigame,
  chooseFamiliePartyMinigame,
  decideFamiliePartyPractice,
  practiceFamiliePartyMinigame,
  retryFamiliePartyFinale,
  tapFamiliePartyFinale,
  tapFamiliePartyDuel,
  useFamiliePartyItem,
  familiePartyLeaderIds,
  totalKeys,
  familiePartyModeLabel,
  isFamiliePartyLast,
  familiePartyRanking,
  familiePartyWinnerNames,
  freeRollFamilieParty,
  claimFamiliePartyTvController,
  inputFamiliePartyTvMinigame,
  normalizeFamiliePartyConfig,
  resolveFamiliePartyField,
  restartFamilieParty,
  rollFamilieParty,
  startFamilieParty,
  offerFamiliePartyLobbyPractice,
  type FamiliePartyCreateOptions,
} from "./familieparty/logic";
import { FAMILIE_PARTY_ITEMS } from "./familieparty/items";
import { eveningRecords } from "./familieparty/records";
import {
  familyMinigamePhone,
  familyMinigameTv,
  type FamilyMinigameInput,
  type FamilyMinigamePhoneTask,
  type FamilyMinigameTvView,
} from "./familieparty/minigames/framework";
import {
  CITY_FIELDS,
  CITY_PATHS,
  CITY_QUARTERS,
  CITY_SHORTCUTS,
  cityFieldByIndex,
  fieldKindLabel,
  type CityField,
  type CityPath,
  type CityQuarter,
  type CityShortcut,
} from "./familieparty/board";
import { positionIndex } from "./familieparty/board-position";
import type { RallyeRoom, SpielabendDiscipline, SpielabendRoom } from "./types";
import {
  PIN_PLACES,
  advancePinRoom,
  initialPinRoom,
  nextPinPlace,
  pinScoreRows,
  restartPinRoom,
  revealPinRound,
  setPinRoom,
  startPinRoom,
} from "./wo-liegt-was/room";
import type { PublicPinState } from "./wo-liegt-was/room";

export const QUIZ_QUESTIONS_PER_ROUND = 10;
export const QUIZ_QUESTION_MS = 25_000;
export const QUIZ_REVEAL_MS = 6_000;
export const REACTION_ROUNDS = 5;
export const REACTION_WAIT_MIN_MS = 2_500;
export const REACTION_WAIT_MAX_MS = 6_000;
export const REACTION_GO_MS = 10_000;
export const REACTION_RESULT_MS = 3_000;
export const WER_TERMS = 5;
export const WER_TERM_MS = 6 * 60_000;
export const ROOM_TTL_MS = 2 * 60 * 60_000;
export const MAX_PLAYERS = 8;

const QUIZ_QUESTIONS = quizData.questions as QuizQuestion[];
const WER_TERMS_CATALOG = werData.terms as WerTerm[];

export function quizCatalog(): QuizQuestion[] {
  return QUIZ_QUESTIONS;
}

export function werCatalog(): WerTerm[] {
  return WER_TERMS_CATALOG;
}

export function roomCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < 4; index += 1) code += String(Math.floor(random() * 10));
  return code;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function log(room: Room, at: number, text: string): void {
  room.log = [...room.log.slice(-5), { at, text } satisfies LogLine];
  room.updatedAt = at;
}

function scoreForOrder(index: number): number {
  if (index === 0) return 3;
  if (index === 1) return 2;
  return 1;
}

export interface NewPlayer {
  id: string;
  name: string;
  guest: boolean;
  /** Figur als Seed; bei Gästen gilt sie nur für diesen Abend. */
  avatarSeed?: string | null;
  /** Gewählte 3D-Teile; bei Gästen ebenso nur für diesen Abend. */
  avatarStyles?: CharacterStyles | null;
}

export interface CreateRoomOptions {
  /** FamilieParty: 2 bis 4 Plätze, schon beim Eröffnen gewählt. */
  maxPlayers?: number;
  familieparty?: FamiliePartyCreateOptions;
}

/** Neue Runde: Gäste dürfen keine eigene Runde eröffnen. */
export function createRoom(
  game: GameId,
  host: NewPlayer,
  code: string,
  now: number = Date.now(),
  options: CreateRoomOptions = {},
): Room {
  if (host.guest) throw new Error("Gäste können keine Runde starten.");
  const familyConfig = normalizeFamiliePartyConfig({
    ...options.familieparty,
    maxPlayers: options.maxPlayers ?? options.familieparty?.maxPlayers,
  });
  const players: GamePlayer[] = [
    {
      id: host.id,
      name: host.name,
      guest: false,
      avatarSeed: host.avatarSeed ?? null,
      avatarStyles: host.avatarStyles ?? null,
    },
  ];
  const base = {
    code,
    hostId: host.id,
    players,
    phase: "lobby" as const,
    round: 1,
    totalRounds:
      game === "quiz"
        ? QUIZ_QUESTIONS_PER_ROUND
        : game === "reaktion"
          ? REACTION_ROUNDS
          : game === "rallye"
            ? RALLYE_DEFAULT_ROUNDS
            : game === "hausrallye"
              ? HAUSRALLYE_ROUNDS
              : game === "familieparty"
                ? familyConfig.rounds
                : game === "spielabend"
                  ? SPIELABEND_DISCIPLINES.length
                  : game === "woliegtwas"
                    ? PIN_PLACES
                    : WER_TERMS,
    createdAt: now,
    updatedAt: now,
    phaseAt: now,
    nextAt: null,
    finished: false,
    log: [{ at: now, text: `Runde eröffnet: ${GAMES[game].title}.` }],
  };

  if (game === "quiz") {
    return {
      ...base,
      game: "quiz",
      questions: [],
      index: 0,
      answers: [],
      revealed: false,
      scores: {},
      lastPoints: {},
    };
  }
  if (game === "reaktion") {
    return {
      ...base,
      game: "reaktion",
      goAt: null,
      roundWinnerId: null,
      roundMs: null,
      earlyIds: [],
      wins: {},
      history: [],
    };
  }
  if (game === "rallye") {
    return {
      ...base,
      game: "rallye",
      positions: {},
      points: {},
      turnIndex: 0,
      roundsPlayed: 1,
      lastRoll: null,
      lastMove: null,
      lastEvent: "",
      winnerId: null,
      minigame: null,
      minigameResult: null,
      minigameIndex: 0,
    };
  }
  if (game === "hausrallye") {
    return {
      ...base,
      game: "hausrallye",
      stationIds: [],
      stationIndex: 0,
      durationMs: 45_000,
      guestMode: "guests",
      answers: [],
      lastResult: null,
      points: {},
      winnerIds: [],
    };
  }
  if (game === "familieparty") {
    const positions = Object.fromEntries(players.map((player) => [player.id, 0]));
    const keys = Object.fromEntries(
      players.map((player) => [player.id, emptyFamiliePartyKeys()]),
    );
    const coins = Object.fromEntries(
      players.map((player) => [player.id, FAMILIE_PARTY_START_COINS]),
    );
    return {
      ...base,
      game: "familieparty",
      mode: familyConfig.mode,
      durationMin: familyConfig.durationMin,
      maxPlayers: familyConfig.maxPlayers,
      lastRoundDouble: familyConfig.lastRoundDouble,
      drinks: familyConfig.drinks,
      positions,
      keys,
      coins,
      turnIndex: 0,
      lastRoll: null,
      lastMove: null,
      lastField: null,
      lastEvent: "Die Stadtkarte wartet auf den Start.",
      leaderIds: players.map((player) => player.id),
      freeRollUsed: [],
      winnerIds: [],
      inventory: Object.fromEntries(players.map((player) => [player.id, []])),
      lastShopRound: Object.fromEntries(players.map((player) => [player.id, 0])),
      lastShop: null,
      lastItemUse: null,
      extraRolls: Object.fromEntries(players.map((player) => [player.id, 0])),
      routeChoices: Object.fromEntries(players.map((player) => [player.id, null])),
      junction: null,
      encounter: null,
      messages: [],
      duel: null,
      lastDuel: null,
      minigame: null,
      minigameHistory: [],
      minigameRound: null,
      minigameAlbum: [],
      practiceSeen: {},
      duelRecord: Object.fromEntries(
        players.map((player) => [player.id, { wins: 0, losses: 0, draws: 0 }]),
      ),
      spectatorCode: familiePartySpectatorCode(code),
      spectators: [],
      spectatorCoins: {},
      finale: null,
    };
  }
  if (game === "woliegtwas") {
    return initialPinRoom(base, now, Math.random);
  }
  if (game === "spielabend") {
    return {
      ...base,
      game: "spielabend",
      index: 0,
      scores: {},
      minigame: null,
      minigameResult: null,
      lastResult: null,
      rallye: null,
      podium: null,
    };
  }
  return {
    ...base,
    game: "werbinich",
    term: null,
    usedTermIds: [],
    guesserId: null,
    openQuestion: null,
    questions: [],
    guesses: [],
    solved: false,
    solvedCount: 0,
    termsDone: 0,
  };
}

export function playerById(room: Room, playerId: string): GamePlayer | undefined {
  return room.players.find((player) => player.id === playerId);
}

export function isRoomExpired(room: Room, now: number = Date.now()): boolean {
  return now - room.updatedAt > ROOM_TTL_MS;
}

/**
 * Figur einer Spielperson setzen oder verwerfen. Reine Anzeige – die Regeln
 * der Runde bleiben unberührt.
 */
export function setPlayerAvatar(room: Room, playerId: string, seed: string | null): Room {
  if (!playerById(room, playerId)) return room;
  const next = structuredClone(room);
  next.players = next.players.map((player) =>
    player.id === playerId ? { ...player, avatarSeed: seed } : player,
  );
  next.updatedAt = Date.now();
  return next;
}

/**
 * Gewählte 3D-Teile einer Spielperson setzen oder verwerfen. Wie der Seed
 * reine Anzeige – die Regeln der Runde bleiben unberührt.
 */
export function setPlayerStyles(
  room: Room,
  playerId: string,
  styles: CharacterStyles | null,
): Room {
  if (!playerById(room, playerId)) return room;
  const next = structuredClone(room);
  next.players = next.players.map((player) =>
    player.id === playerId ? { ...player, avatarStyles: styles } : player,
  );
  next.updatedAt = Date.now();
  return next;
}

export function canJoin(room: Room): boolean {
  if (room.game === "familieparty") {
    return room.phase === "lobby" && room.players.length < room.maxPlayers;
  }
  const limit =
    room.game === "rallye" || room.game === "spielabend" ? RALLYE_MAX_PLAYERS : MAX_PLAYERS;
  return room.phase === "lobby" && room.players.length < limit;
}

export function joinRoom(room: Room, player: NewPlayer, now: number = Date.now()): Room {
  const next = structuredClone(room);
  const existing = playerById(next, player.id);
  if (existing) {
    // Wer später eine Figur baut, kommt mit Seed zurück – der Platz zieht mit.
    if (!existing.avatarSeed && player.avatarSeed) {
      next.players = next.players.map((entry) =>
        entry.id === player.id
          ? {
              ...entry,
              avatarSeed: player.avatarSeed,
              avatarStyles: player.avatarStyles ?? entry.avatarStyles ?? null,
            }
          : entry,
      );
      next.updatedAt = now;
    }
    return next;
  }
  if (!canJoin(next)) throw new Error("Die Runde läuft bereits.");
  next.players = [
    ...next.players,
    {
      id: player.id,
      name: player.name,
      guest: player.guest,
      avatarSeed: player.avatarSeed ?? null,
      avatarStyles: player.avatarStyles ?? null,
    },
  ];
  if (next.game === "familieparty") ensureFamiliePartyPlayer(next, player.id);
  log(next, now, `${player.name} ist dabei.`);
  return next;
}

export function startRoom(
  room: Room,
  actorId: string,
  now: number = Date.now(),
  options: { rounds?: number; seconds?: number; mode?: "family" | "guests" } = {},
): Room {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Runde.");
  if (room.phase !== "lobby") throw new Error("Die Runde läuft bereits.");
  if (room.players.length < 1) throw new Error("Es spielt noch niemand mit.");

  if (room.game === "rallye") return startRallye(room, actorId, now, options.rounds);
  if (room.game === "hausrallye") {
    return startHausrallye(room, actorId, now, options);
  }
  if (room.game === "familieparty") return startFamilieParty(room, actorId, now);
  if (room.game === "woliegtwas") return startPinRoom(room, actorId, now);
  if (room.game === "spielabend") return startSpielabend(room, actorId, now);

  const next = structuredClone(room) as Room;
  if (next.game === "quiz") {
    (next as QuizRoom).scores = Object.fromEntries(next.players.map((p) => [p.id, 0]));
    (next as QuizRoom).questions = chooseQuizQuestions();
    (next as QuizRoom).index = 0;
    startQuizQuestion(next, now);
  } else if (next.game === "reaktion") {
    (next as ReactionRoom).wins = Object.fromEntries(next.players.map((p) => [p.id, 0]));
    (next as ReactionRoom).history = [];
    next.round = 1;
    startReactionRound(next, now);
  } else {
    next.round = 1;
    (next as WerRoom).solvedCount = 0;
    (next as WerRoom).termsDone = 0;
    (next as WerRoom).usedTermIds = [];
    startWerTerm(next, now);
  }
  return next;
}

function chooseQuizQuestions(random: () => number = Math.random): QuizQuestion[] {
  return shuffle(QUIZ_QUESTIONS, random).slice(0, QUIZ_QUESTIONS_PER_ROUND);
}

function startQuizQuestion(room: Room, now: number): void {
  const quiz = room as QuizRoom;
  quiz.phase = "frage";
  quiz.revealed = false;
  quiz.answers = [];
  quiz.lastPoints = {};
  quiz.phaseAt = now;
  quiz.nextAt = now + QUIZ_QUESTION_MS;
  log(quiz, now, `Frage ${quiz.index + 1} von ${quiz.questions.length}.`);
}

export function answerQuiz(room: QuizRoom, playerId: string, choice: number, now?: number): QuizRoom;
export function answerQuiz(room: Room, playerId: string, choice: number, now?: number): Room;
export function answerQuiz(
  room: Room,
  playerId: string,
  choice: number,
  now: number = Date.now(),
): Room {
  if (room.game !== "quiz") throw new Error("Kein Quiz.");
  if (room.phase !== "frage" || room.nextAt === null || now > room.nextAt) {
    throw new Error("Die Frage ist schon vorbei.");
  }
  if (!playerById(room, playerId)) throw new Error("Nicht in dieser Runde.");
  if (room.answers.some((answer) => answer.playerId === playerId)) return room;
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) throw new Error("Ungültige Antwort.");

  const next = structuredClone(room) as QuizRoom;
  next.answers.push({ playerId, choice, at: now });
  next.updatedAt = now;
  if (next.answers.length >= next.players.length) {
    revealQuiz(next, now);
  }
  return next;
}

function revealQuiz(room: QuizRoom, now: number): void {
  if (room.revealed) return;
  const question = room.questions[room.index];
  const correct = room.answers
    .filter((answer) => answer.choice === question.correct)
    .sort((a, b) => a.at - b.at);
  room.lastPoints = {};
  correct.forEach((answer, index) => {
    const points = scoreForOrder(index);
    room.scores[answer.playerId] = (room.scores[answer.playerId] ?? 0) + points;
    room.lastPoints[answer.playerId] = points;
  });
  if (correct.length === 0) {
    log(room, now, "Niemand hatte es richtig.");
  }
  room.revealed = true;
  room.phase = "aufloesung";
  room.phaseAt = now;
  room.nextAt = now + QUIZ_REVEAL_MS;
  room.updatedAt = now;
}

function startReactionRound(room: Room, now: number, random: () => number = Math.random): void {
  const reaction = room as ReactionRoom;
  reaction.phase = "warten";
  reaction.phaseAt = now;
  reaction.roundWinnerId = null;
  reaction.roundMs = null;
  reaction.earlyIds = [];
  const delay =
    REACTION_WAIT_MIN_MS + Math.floor(random() * (REACTION_WAIT_MAX_MS - REACTION_WAIT_MIN_MS));
  reaction.goAt = now + delay;
  reaction.nextAt = reaction.goAt;
  log(reaction, now, `Runde ${reaction.round}: warten …`);
}

export function pressReaction(room: ReactionRoom, playerId: string, now?: number): ReactionRoom;
export function pressReaction(room: Room, playerId: string, now?: number): Room;
export function pressReaction(room: Room, playerId: string, now: number = Date.now()): Room {
  if (room.game !== "reaktion") throw new Error("Kein Reaktionsduell.");
  if (!playerById(room, playerId)) throw new Error("Nicht in dieser Runde.");
  if (room.phase !== "warten" && room.phase !== "go") return room;

  const next = structuredClone(room) as ReactionRoom;
  const player = playerById(next, playerId);
  if (next.phase === "warten") {
    next.earlyIds = [playerId];
    next.roundWinnerId = null;
    next.roundMs = null;
    next.phase = "runde";
    next.phaseAt = now;
    next.nextAt = now + REACTION_RESULT_MS;
    log(next, now, `${player?.name ?? "Jemand"} war zu früh – Runde verloren.`);
    return next;
  }

  if (next.roundWinnerId !== null) return next;
  next.roundWinnerId = playerId;
  next.roundMs = next.goAt === null ? null : now - next.goAt;
  next.wins[playerId] = (next.wins[playerId] ?? 0) + 1;
  next.phase = "runde";
  next.phaseAt = now;
  next.nextAt = now + REACTION_RESULT_MS;
  log(next, now, `${player?.name ?? "Jemand"} gewinnt Runde ${next.round} (${next.roundMs} ms).`);
  return next;
}

function startWerTerm(room: Room, now: number, random: () => number = Math.random): void {
  const wer = room as WerRoom;
  const remaining = WER_TERMS_CATALOG.filter((term) => !wer.usedTermIds.includes(term.id));
  const term = remaining[Math.floor(random() * remaining.length)] ?? WER_TERMS_CATALOG[0];
  wer.usedTermIds = [...wer.usedTermIds, term.id];
  wer.term = term;
  wer.guesserId = wer.players[(wer.round - 1) % wer.players.length]?.id ?? null;
  wer.openQuestion = null;
  wer.questions = [];
  wer.guesses = [];
  wer.solved = false;
  wer.phase = "frage_wer";
  wer.phaseAt = now;
  wer.nextAt = now + WER_TERM_MS;
  const guesser = wer.players.find((player) => player.id === wer.guesserId);
  log(wer, now, `Begriff ${wer.round}: ${guesser?.name ?? "jemand"} ratet.`);
}

export function askWerQuestion(room: WerRoom, playerId: string, text: string, now?: number): WerRoom;
export function askWerQuestion(room: Room, playerId: string, text: string, now?: number): Room;
export function askWerQuestion(
  room: Room,
  playerId: string,
  text: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "werbinich") throw new Error("Kein Wer-bin-ich.");
  if (room.phase !== "frage_wer") throw new Error("Gerade wird nicht gefragt.");
  if (room.guesserId !== playerId) throw new Error("Nur die ratende Person fragt.");
  if (room.openQuestion) throw new Error("Die letzte Frage ist noch offen.");
  const trimmed = text.trim().slice(0, 140);
  if (trimmed.length < 3) throw new Error("Die Frage ist zu kurz.");

  const next = structuredClone(room) as WerRoom;
  next.openQuestion = { text: trimmed, byId: playerId };
  next.updatedAt = now;
  return next;
}

export function answerWerQuestion(room: WerRoom, playerId: string, answer: "ja" | "nein", now?: number): WerRoom;
export function answerWerQuestion(room: Room, playerId: string, answer: "ja" | "nein", now?: number): Room;
export function answerWerQuestion(
  room: Room,
  playerId: string,
  answer: "ja" | "nein",
  now: number = Date.now(),
): Room {
  if (room.game !== "werbinich") throw new Error("Kein Wer-bin-ich.");
  if (room.phase !== "frage_wer") throw new Error("Gerade wird nicht geantwortet.");
  if (room.guesserId === playerId) throw new Error("Die ratende Person antwortet nicht selbst.");
  if (!room.openQuestion) throw new Error("Es liegt keine Frage vor.");
  if (answer !== "ja" && answer !== "nein") throw new Error("Antwort ist ja oder nein.");

  const next = structuredClone(room) as WerRoom;
  const question = next.openQuestion!;
  const player = playerById(next, playerId);
  next.questions = [
    ...next.questions,
    { text: question.text, answer, byName: player?.name ?? "Jemand" },
  ];
  next.openQuestion = null;
  next.updatedAt = now;
  log(next, now, `${player?.name ?? "Jemand"} antwortet: ${answer}.`);
  return next;
}

export function normalizeGuess(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

export function guessWer(room: WerRoom, playerId: string, text: string, now?: number): WerRoom;
export function guessWer(room: Room, playerId: string, text: string, now?: number): Room;
export function guessWer(room: Room, playerId: string, text: string, now: number = Date.now()): Room {
  if (room.game !== "werbinich") throw new Error("Kein Wer-bin-ich.");
  if (room.phase !== "frage_wer") throw new Error("Gerade wird nicht geraten.");
  if (room.guesserId !== playerId) throw new Error("Nur die ratende Person rät.");
  if (room.openQuestion) throw new Error("Erst die offene Frage beantworten.");
  const guess = text.trim().slice(0, 120);
  if (guess.length < 2) throw new Error("Der Tipp ist zu kurz.");

  const next = structuredClone(room) as WerRoom;
  const term = next.term;
  const normalized = normalizeGuess(guess);
  const hit =
    term !== null &&
    [term.term, ...term.aliases].some((candidate) => normalizeGuess(candidate) === normalized);

  if (hit) {
    next.solved = true;
    next.solvedCount += 1;
    next.phase = "geloest";
    next.phaseAt = now;
    next.nextAt = null;
    log(next, now, `Richtig: ${term.term}.`);
  } else {
    next.guesses = [...next.guesses, { text: guess, byId: playerId }];
    log(next, now, `„${guess}“ war es nicht.`);
  }
  next.updatedAt = now;
  return next;
}

export function nextWerTerm(room: WerRoom, actorId: string, now?: number): WerRoom;
export function nextWerTerm(room: Room, actorId: string, now?: number): Room;
export function nextWerTerm(room: Room, actorId: string, now: number = Date.now()): Room {
  if (room.game !== "werbinich") throw new Error("Kein Wer-bin-ich.");
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person schaltet weiter.");
  if (room.phase !== "geloest" && room.phase !== "auswertung") {
    throw new Error("Der Begriff läuft noch.");
  }

  const next = structuredClone(room) as WerRoom;
  next.termsDone += 1;
  if (next.termsDone >= WER_TERMS) {
    next.phase = "ergebnis";
    next.finished = true;
    next.nextAt = null;
    next.updatedAt = now;
    log(next, now, `Runde vorbei: ${next.solvedCount} von ${WER_TERMS} Begriffen gelöst.`);
    return next;
  }
  next.round += 1;
  startWerTerm(next, now);
  return next;
}

/** Zeitbasierte Übergänge; wird vom Server-Timer und bei jedem Lesen aufgerufen. */
export function advance(room: Room, now: number = Date.now()): Room {
  if (room.nextAt === null || now < room.nextAt) return room;

  const next = structuredClone(room) as Room;

  if (next.game === "rallye") return advanceRallye(next as RallyeRoom, now);
  if (next.game === "hausrallye") return advanceHausrallye(next as HausrallyeRoom, now);
  if (next.game === "spielabend") return advanceSpielabend(next as SpielabendRoom, now);
  if (next.game === "familieparty") return advanceFamilieParty(next as FamiliePartyRoom, now);
  if (next.game === "woliegtwas") return advancePinRoom(next as WoLiegtWasRoom, now);

  if (next.game === "quiz") {
    const quiz = next as QuizRoom;
    if (quiz.phase === "frage") {
      revealQuiz(quiz, now);
    } else if (quiz.phase === "aufloesung") {
      if (quiz.index + 1 >= quiz.questions.length) {
        quiz.phase = "ergebnis";
        quiz.finished = true;
        quiz.nextAt = null;
        log(quiz, now, "Quiz vorbei.");
      } else {
        quiz.index += 1;
        startQuizQuestion(quiz, now);
      }
    }
    return quiz;
  }

  if (next.game === "reaktion") {
    const reaction = next as ReactionRoom;
    if (reaction.phase === "warten") {
      reaction.phase = "go";
      reaction.phaseAt = now;
      reaction.nextAt = now + REACTION_GO_MS;
      log(reaction, now, "JETZT!");
    } else if (reaction.phase === "go") {
      reaction.phase = "runde";
      reaction.roundWinnerId = null;
      reaction.roundMs = null;
      reaction.phaseAt = now;
      reaction.nextAt = now + REACTION_RESULT_MS;
      log(reaction, now, "Niemand war schnell genug.");
    } else if (reaction.phase === "runde") {
      reaction.history = [
        ...reaction.history,
        {
          round: reaction.round,
          winnerId: reaction.roundWinnerId,
          ms: reaction.roundMs,
          earlyIds: reaction.earlyIds,
        },
      ];
      if (reaction.round >= REACTION_ROUNDS) {
        reaction.phase = "ergebnis";
        reaction.finished = true;
        reaction.nextAt = null;
        log(reaction, now, "Fünf Runden vorbei.");
      } else {
        reaction.round += 1;
        startReactionRound(reaction, now);
      }
    }
    return reaction;
  }

  const wer = next as WerRoom;
  if (wer.phase === "frage_wer") {
    wer.phase = "auswertung";
    wer.phaseAt = now;
    wer.nextAt = null;
    log(wer, now, `Zeit vorbei – gesucht war ${wer.term?.term ?? "?"}.`);
  }
  return wer;
}

export function restartRoom(
  room: Room,
  actorId: string,
  now: number = Date.now(),
  options: { rounds?: number } = {},
): Room {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  const next = structuredClone(room) as Room;
  next.finished = false;
  next.round = 1;

  if (next.game === "spielabend") return restartSpielabend(next as SpielabendRoom, actorId, now);

  if (next.game === "familieparty") {
    return restartFamilieParty(next as FamiliePartyRoom, actorId, now);
  }

  if (next.game === "woliegtwas") {
    return restartPinRoom(next as WoLiegtWasRoom, actorId, now);
  }

  if (next.game === "hausrallye") {
    return restartHausrallye(next as HausrallyeRoom, actorId, now);
  }

  if (next.game === "rallye") {
    const rallye = next as RallyeRoom;
    rallye.phase = "brett";
    rallye.turnIndex = 0;
    rallye.roundsPlayed = 1;
    rallye.positions = Object.fromEntries(rallye.players.map((player) => [player.id, 0]));
    rallye.points = Object.fromEntries(rallye.players.map((player) => [player.id, 0]));
    rallye.lastRoll = null;
    rallye.lastMove = null;
    rallye.winnerId = null;
    rallye.lastEvent = "Neue Runde – die erste Person würfelt.";
    if (options.rounds !== undefined) rallye.totalRounds = clampRounds(options.rounds);
    rallye.minigame = null;
    rallye.minigameResult = null;
    rallye.minigameIndex = 0;
    rallye.phaseAt = now;
    rallye.nextAt = null;
    rallye.updatedAt = now;
    return rallye;
  }

  if (next.game === "quiz") {
    const quiz = next as QuizRoom;
    quiz.questions = chooseQuizQuestions();
    quiz.index = 0;
    quiz.scores = Object.fromEntries(quiz.players.map((player) => [player.id, 0]));
    quiz.answers = [];
    quiz.revealed = false;
    startQuizQuestion(quiz, now);
  } else if (next.game === "reaktion") {
    const reaction = next as ReactionRoom;
    reaction.wins = Object.fromEntries(reaction.players.map((player) => [player.id, 0]));
    reaction.history = [];
    reaction.round = 1;
    startReactionRound(reaction, now);
  } else {
    const wer = next as WerRoom;
    wer.solvedCount = 0;
    wer.termsDone = 0;
    wer.usedTermIds = [];
    wer.round = 1;
    startWerTerm(wer, now);
  }
  return next;
}

export interface RankingRow {
  playerId: string;
  name: string;
  guest: boolean;
  value: number;
  label: string;
}

export function ranking(room: Room): RankingRow[] {
  if (room.game === "rallye") {
    return rallyeRanking(room).map((row) => ({
      playerId: row.playerId,
      name: row.name,
      guest: row.guest,
      value: row.value,
      label: row.label,
    }));
  }
  if (room.game === "hausrallye") {
    return hausrallyeRanking(room);
  }
  if (room.game === "familieparty") {
    return familiePartyRanking(room);
  }
  if (room.game === "woliegtwas") {
    return pinScoreRows(room).map((row) => ({
      ...row,
      guest: room.players.find((player) => player.id === row.playerId)?.guest ?? false,
      value: row.points,
      label: `${row.points} P.`,
    }));
  }
  if (room.game === "spielabend") {
    return spielabendRanking(room);
  }
  if (room.game === "quiz") {
    return [...room.players]
      .map((player) => ({
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        value: room.scores[player.id] ?? 0,
        label: `${room.scores[player.id] ?? 0} P.`,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "de"));
  }
  if (room.game === "reaktion") {
    return [...room.players]
      .map((player) => ({
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        value: room.wins[player.id] ?? 0,
        label: `${room.wins[player.id] ?? 0} Siege`,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "de"));
  }
  return room.players.map((player) => ({
    playerId: player.id,
    name: player.name,
    guest: player.guest,
    value: room.solvedCount,
    label: `${room.solvedCount} von ${WER_TERMS}`,
  }));
}

export function canCreateRoom(player: { guest: boolean }): boolean {
  return !player.guest;
}

// --- Öffentliche Sicht -----------------------------------------------------

export interface PublicQuizState {
  index: number;
  total: number;
  category: string;
  difficulty: string;
  question: string;
  answers: string[];
  revealed: boolean;
  correct: number | null;
  explanation: string | null;
  counts: number[] | null;
  answeredIds: string[];
  scores: Record<string, number>;
  lastPoints: Record<string, number>;
}

export interface PublicReactionState {
  winnerId: string | null;
  winnerName: string | null;
  ms: number | null;
  earlyNames: string[];
  wins: Record<string, number>;
  history: { round: number; winnerName: string | null; ms: number | null; earlyNames: string[] }[];
}

export interface PublicMinigameState {
  id: MinigameId;
  title: string;
  auftrag: string;
  /** Zusatztext des Spiels, z. B. die Frage der Schätzrunde. */
  detail: string | null;
  /** Bereits sichtbarer Anfang einer Farbreihe. */
  reihe: number[] | null;
  phase: Room["phase"];
  startsAt: number;
  endsAt: number;
  durationMs: number;
  players: MinigameAnzeigeRow[];
  result: MinigameResult | null;
}

export interface PublicRallyeState {
  minigame: PublicMinigameState | null;
  positions: Record<string, number>;
  points: Record<string, number>;
  turnId: string | null;
  turnName: string | null;
  roundsPlayed: number;
  totalRounds: number;
  lastRoll: { playerId: string; die: number } | null;
  lastMove: { playerId: string; from: number; to: number; steps: number } | null;
  lastEvent: string;
  winnerId: string | null;
  boardSize: number;
}

export interface PublicHausrallyeState {
  mode: "family" | "guests";
  durationMs: number;
  station: {
    index: number;
    total: number;
    id: string;
    name: string;
    prompt: string;
    example: string;
    kind: "number" | "choice" | "action";
    actionLabel: string | null;
    options: { id: string; label: string }[] | null;
  } | null;
  submittedIds: string[];
  points: Record<string, number>;
  lastResult: {
    stationId: string;
    stationName: string;
    room: string;
    correctLabels: string[];
    submitted: number;
    points: Record<string, number>;
    fastestId: string | null;
    fastestName: string | null;
  } | null;
  winnerIds: string[];
  winnerNames: string[];
}

export interface PublicWerState {
  term: { term: string; category: string; hint: string; explanation: string } | null;
  guesserId: string | null;
  guesserName: string | null;
  openQuestion: { text: string; byName: string } | null;
  questions: { text: string; answer: "ja" | "nein"; byName: string }[];
  guesses: string[];
  solved: boolean;
  solvedCount: number;
  termsDone: number;
}

export interface PublicFamiliePartyBoard {
  fields: CityField[];
  quarters: CityQuarter[];
  shortcuts: CityShortcut[];
  /** Alle Kanten des Weggraphen, auch die Hauptwege. */
  paths: CityPath[];
}

export interface PublicFamiliePartyDuel {
  id: string;
  challengerId: string;
  challengerName: string;
  targetId: string;
  targetName: string;
  stake: number;
  status: "reiz" | "entschieden";
  startsAt: number;
  endsAt: number;
  winnerId: string | null;
  winnerName: string | null;
  loserId: string | null;
  loserName: string | null;
  outcome: "tap" | "draw" | "timeout" | null;
  message: string;
  myRole: "challenger" | "target" | "spectator" | null;
  myTapAt: number | null;
  opponentTapped: boolean;
  /** Nur am TV: beide Tipps nach der Auflösung. */
  taps: { playerId: string; name: string; at: number }[] | null;
}

export interface PublicFamiliePartyBet {
  playerId: string;
  playerName: string;
  pickId: string;
  pickName: string;
  stake: number;
  odds: number;
  payout: number | null;
}

export interface PublicFamiliePartyMinigame {
  id: string;
  gameId: import("./familieparty/minigames/types").FamilyMinigameId;
  title: string;
  fieldId: string;
  mode: import("./familieparty/minigames/types").FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: import("./familieparty/minigames/types").FamilyMinigameTeam[];
  status: "auswahl" | "angebot" | "uebung" | "wetten" | "lauf" | "ergebnis";
  choiceEndsAt: number | null;
  chooserId: string | null;
  chooserName: string | null;
  chosenIndex: number | null;
  choices: {
    index: number;
    form: import("./familieparty/minigames/types").FamilyMinigameForm;
    durationSec: number;
    reward: "punkte" | "duell";
  }[];
  form: import("./familieparty/minigames/types").FamilyMinigameForm;
  offerEndsAt: number | null;
  knownByMe: boolean;
  practice: {
    canContinue: boolean;
    result: {
      goal: string;
      hitRate: string | null;
      rows: { playerId: string; name: string; value: string }[];
    } | null;
  } | null;
  startsAt: number;
  bettingEndsAt: number;
  countdownEndsAt: number;
  endsAt: number;
  entrants: { id: string; name: string; odds: number }[];
  bets: PublicFamiliePartyBet[];
  myBet: PublicFamiliePartyBet | null;
  /** Nur am TV: die gemeinsame Bühne. */
  tv: FamilyMinigameTvView | null;
  /** Nur am Handy und nur für Teilnehmende. */
  phone: FamilyMinigamePhoneTask | null;
  result: {
    winnerId: string | null;
    winnerName: string | null;
    ranking: { playerId: string; name: string; award: number }[];
    consolationIds: string[];
    tiedTop: boolean;
    solution: string | null;
    recordLine: string | null;
    newRecordIds: string[];
  } | null;
}

export interface PublicFamiliePartyFinaleRow {
  playerId: string;
  name: string;
  keys: number;
  hits: number;
  bestOffsetMs: number | null;
  hasMarker: boolean;
  isCurrent: boolean;
}

export interface PublicFamiliePartyFinale {
  status: "lauf" | "ergebnis";
  gate: number;
  gates: number;
  currentPlayerId: string | null;
  currentName: string | null;
  turnEndsAt: number | null;
  /** Nur am TV und bei Zuschauern: das Timing-Fenster. */
  window: { start: number; end: number } | null;
  order: PublicFamiliePartyFinaleRow[];
  lastAttempt: {
    playerId: string;
    name: string;
    gate: number;
    hit: boolean;
    auto: boolean;
  } | null;
  retryPending: boolean;
  retryUsed: boolean;
  currentHasMarker: boolean;
  result: {
    rows: {
      playerId: string;
      name: string;
      place: number;
      keys: number;
      coins: number;
      hits: number;
      total: number;
      minigameWins: number;
      duelWins: number;
      duelLosses: number;
      duelDraws: number;
      winner: boolean;
    }[];
    winnerNames: string[];
    tiedTop: boolean;
    solution: string;
  } | null;
}

export interface PublicFamiliePartyAlbumEntry {
  round: number;
  gameId: string;
  title: string;
  winnerNames: string[];
}

export interface PublicFamiliePartyState {
  mode: FamiliePartyRoom["mode"];
  modeLabel: string;
  drinks: boolean;
  durationMin: number;
  maxPlayers: number;
  lastRoundDouble: boolean;
  turnId: string | null;
  turnName: string | null;
  round: number;
  totalRounds: number;
  positions: Record<string, number>;
  keys: Record<string, FamiliePartyKeys>;
  coins: Record<string, number>;
  leaderIds: string[];
  leaderNames: string[];
  freeRollAvailable: boolean;
  lastRoll: FamiliePartyRoom["lastRoll"];
  lastMove: FamiliePartyRoom["lastMove"];
  lastField: FamiliePartyRoom["lastField"];
  lastEvent: string;
  /** Offene Wegwahl; nur die aktive Person und der TV sehen sie. */
  junction: FamiliePartyRoom["junction"];
  currentField: {
    id: string;
    name: string;
    kind: string;
    kindLabel: string;
    text: string;
    quarter: string;
  } | null;
  /** Nur am TV: die vollständige Karte. Das Handy bekommt seine Aktion. */
  board: PublicFamiliePartyBoard | null;
  inventory: Record<string, FamiliePartyRoom["inventory"][string]>;
  shop: FamiliePartyItemDefinition[];
  shopLockReason: string | null;
  encounter: FamiliePartyRoom["encounter"];
  lastShop: FamiliePartyRoom["lastShop"];
  lastItemUse: FamiliePartyRoom["lastItemUse"];
  duel: PublicFamiliePartyDuel | null;
  lastDuel: PublicFamiliePartyDuel | null;
  duelTargets: { id: string; name: string }[];
  messages: { id: string; fromId: string; fromName: string; toId: string; toName: string; text: string; at: number }[];
  minigame: PublicFamiliePartyMinigame | null;
  /** Person, die am TV mit Pfeiltasten/Leertaste steuert (optional). */
  tvPlayerId: string | null;
  tvPlayerName: string | null;
  finale: PublicFamiliePartyFinale | null;
  album: PublicFamiliePartyAlbumEntry[];
  /** Nur die eigene Merkliste; nie die der anderen. */
  practiceSeen: import("./familieparty/minigames/catalog").AnyGameId[];
  records: { gameId: import("./familieparty/minigames/types").FamilyMinigameId; line: string }[];
  result: PublicFamiliePartyFinale["result"];
  myRole: "player" | "spectator" | "tv";
  spectators: { id: string; name: string }[];
  spectatorCode: string;
  spectatorPath: string;
  spectatorCoins: number | null;
  winnerIds: string[];
  winnerNames: string[];
}

export interface PublicSpielabendState {
  index: number;
  total: number;
  discipline: SpielabendDiscipline;
  disciplineTitle: string;
  scores: Record<string, number>;
  standings: RankingRow[];
  minigame: PublicMinigameState | null;
  rallye: PublicRallyeState | null;
  lastResult: {
    id: SpielabendDiscipline;
    title: string;
    rows: { playerId: string; name: string; label: string }[];
    punkte: Record<string, number>;
  } | null;
  joinCode: string;
  joinExpiresAt: number;
  podium: { playerId: string; name: string; place: number; points: number }[] | null;
}

export interface PublicRoom {
  code: string;
  game: GameId;
  /** Serverzeit beim Erzeugen dieser Sicht – Clients rechnen Anzeigen damit weiter. */
  now: number;
  hostId: string;
  players: GamePlayer[];
  phase: Room["phase"];
  round: number;
  totalRounds: number;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  log: LogLine[];
  ranking: RankingRow[];
  quiz: PublicQuizState | null;
  reaktion: PublicReactionState | null;
  wer: PublicWerState | null;
  rallye: PublicRallyeState | null;
  spielabend: PublicSpielabendState | null;
  hausrallye: PublicHausrallyeState | null;
  familieparty: PublicFamiliePartyState | null;
  woliegtwas: PublicPinState | null;
}

function publicMinigameState(
  run: MinigameRun,
  phase: Room["phase"],
  result: MinigameResult | null,
  now: number,
): PublicMinigameState {
  return {
    id: run.id,
    title: minigameTitle(run.id),
    auftrag: minigameAuftrag(run.id),
    detail: minigameDetail(run, now),
    reihe: minigameReihe(run, now),
    phase,
    startsAt: run.startedAt,
    endsAt: run.endsAt,
    durationMs: run.endsAt - run.startedAt,
    players: minigameAnzeige(run, now),
    result,
  };
}

function publicRallyeState(room: RallyeRoom, now: number): PublicRallyeState {
  return {
    minigame: room.minigame
      ? publicMinigameState(room.minigame, room.phase, room.minigameResult, now)
      : null,
    positions: room.positions,
    points: room.points,
    turnId: room.players[room.turnIndex]?.id ?? null,
    turnName: room.players[room.turnIndex]?.name ?? null,
    roundsPlayed: room.roundsPlayed,
    totalRounds: room.totalRounds,
    lastRoll: room.lastRoll,
    lastMove: room.lastMove,
    lastEvent: room.lastEvent,
    winnerId: room.winnerId,
    boardSize: RALLYE_TILES.length,
  };
}

function publicFamiliePartyDuel(
  duel: FamiliePartyDuel,
  room: FamiliePartyRoom,
  isTv: boolean,
  viewerId: string | null,
): PublicFamiliePartyDuel {
  const nameOf = (id: string | null) =>
    id === null ? null : (playerById(room, id)?.name ?? "Jemand");
  const myRole =
    viewerId === duel.challengerId
      ? "challenger"
      : viewerId === duel.targetId
        ? "target"
        : viewerId
          ? "spectator"
          : null;
  return {
    id: duel.id,
    challengerId: duel.challengerId,
    challengerName: nameOf(duel.challengerId) ?? "Jemand",
    targetId: duel.targetId,
    targetName: nameOf(duel.targetId) ?? "Jemand",
    stake: duel.stake,
    status: duel.status,
    startsAt: duel.startsAt,
    endsAt: duel.endsAt,
    winnerId: duel.winnerId,
    winnerName: nameOf(duel.winnerId),
    loserId: duel.loserId,
    loserName: nameOf(duel.loserId),
    outcome: duel.outcome,
    message: duel.message,
    myRole,
    myTapAt: viewerId ? (duel.taps.find((tap) => tap.playerId === viewerId)?.at ?? null) : null,
    opponentTapped: Boolean(
      viewerId &&
        duel.taps.some(
          (tap) =>
            tap.playerId !== viewerId &&
            (tap.playerId === duel.challengerId || tap.playerId === duel.targetId),
        ),
    ),
    taps:
      isTv && duel.status === "entschieden"
        ? duel.taps.map((tap) => ({
            playerId: tap.playerId,
            name: nameOf(tap.playerId) ?? "Jemand",
            at: tap.at,
          }))
        : null,
  };
}

function publicFamiliePartyMinigame(
  game: FamiliePartyMinigame,
  room: FamiliePartyRoom,
  isTv: boolean,
  viewerId: string | null,
  now: number,
  isSpectator = false,
): PublicFamiliePartyMinigame {
  const nameOf = (id: string | null) =>
    id === null
      ? null
      : (playerById(room, id)?.name ??
        room.spectators.find((spectator) => spectator.id === id)?.name ??
        "Jemand");
  const revealsStage = isTv || isSpectator;
  const referenceId = viewerId ?? room.hostId;
  const bets = game.bets.map((bet) => ({
    playerId: bet.playerId,
    playerName: nameOf(bet.playerId) ?? "Jemand",
    pickId: bet.pickId,
    pickName: nameOf(bet.pickId) ?? "Jemand",
    stake: bet.stake,
    odds: bet.odds,
    payout: bet.payout,
  }));
  const evaluation = game.evaluation;
  const practiceEvaluation = game.practiceResult;
  const activeRun = game.status === "uebung" && game.practiceRun ? game.practiceRun : game.run;
  const stageEvaluation = game.status === "uebung" ? practiceEvaluation : evaluation;
  const resultRanking = game.ranking.map((id) => ({
    playerId: id,
    name: nameOf(id) ?? "Jemand",
    award: game.awards[id] ?? 0,
  }));
  const tv =
    revealsStage && game.status !== "auswahl"
      ? familyMinigameTv(activeRun, now, stageEvaluation)
      : null;
  const phone =
    !revealsStage &&
    viewerId &&
    game.status !== "auswahl" &&
    (game.status === "lauf" || (game.status === "uebung" && !practiceEvaluation))
      ? familyMinigamePhone(activeRun, viewerId, now, stageEvaluation)
      : null;
  const choices = game.choices.map((choice, index) => ({
    index,
    form: choice.form,
    durationSec: Math.ceil(choice.durationMs / 1_000),
    reward: choice.reward,
  }));
  const practiceRows =
    practiceEvaluation &&
    game.ranking
      .map((id) => {
        const core = practiceEvaluation.coreValues?.[id];
        return core ? { playerId: id, name: nameOf(id) ?? "Jemand", value: core.display } : null;
      })
      .filter((row): row is { playerId: string; name: string; value: string } => Boolean(row));
  return {
    id: game.id,
    gameId: game.gameId,
    title: game.status === "auswahl" ? "Kartenwahl" : game.title,
    fieldId: game.fieldId,
    mode: game.mode,
    teams: game.teams,
    teamDefinitions: game.teamDefinitions,
    status: game.status,
    choiceEndsAt: game.choiceEndsAt,
    chooserId: game.chooserId,
    chooserName: nameOf(game.chooserId),
    chosenIndex: game.chosenIndex,
    choices,
    form: game.run.form,
    offerEndsAt: game.offerEndsAt,
    knownByMe: viewerId ? game.knownIds.includes(viewerId) : false,
    startsAt: game.startsAt,
    bettingEndsAt: game.bettingEndsAt,
    countdownEndsAt: game.countdownEndsAt,
    endsAt: game.endsAt,
    entrants: game.ranking.map((id) => ({
      id,
      name: nameOf(id) ?? "Jemand",
      odds: familiePartyOdds(room, referenceId, id),
    })),
    bets: revealsStage ? bets : bets.filter((bet) => bet.playerId === viewerId),
    myBet: viewerId ? (bets.find((bet) => bet.playerId === viewerId) ?? null) : null,
    tv,
    phone,
    practice:
      game.status === "angebot" || game.status === "uebung"
        ? {
            canContinue: Boolean(
              practiceEvaluation && viewerId !== null && viewerId === room.hostId,
            ),
            result: practiceEvaluation
              ? {
                  goal: game.practiceGoal,
                  hitRate: practiceEvaluation.hitRate ?? null,
                  rows: practiceRows ?? [],
                }
              : null,
          }
        : null,
    result:
      game.status === "ergebnis"
        ? {
            winnerId: evaluation?.winnerIds[0] ?? null,
            winnerName: nameOf(evaluation?.winnerIds[0] ?? null),
            ranking:
              revealsStage || !viewerId
                ? resultRanking
                : resultRanking.filter((row) => row.playerId === viewerId),
            consolationIds: revealsStage
              ? game.consolationIds
              : game.consolationIds.filter((id) => id === viewerId),
            tiedTop: evaluation?.tiedTop ?? false,
            // Die Auflösung bleibt am TV; das Handy bekommt nie die Lösung.
            solution: revealsStage ? (evaluation?.solution ?? null) : null,
            recordLine: revealsStage ? game.recordLine : null,
            newRecordIds: game.newRecordIds,
          }
        : null,
  };
}

function publicFamiliePartyFinale(
  room: FamiliePartyRoom,
  revealsStage: boolean,
  viewerId: string | null,
): PublicFamiliePartyFinale | null {
  const finale = room.finale;
  if (!finale) return null;
  const currentId = finale.status === "lauf" ? (finale.order[finale.turnIndex] ?? null) : null;
  const current = currentId ? (room.players.find((player) => player.id === currentId) ?? null) : null;
  const ranking = finale.status === "ergebnis" ? familiePartyFinaleRanking(room) : null;
  const rows = ranking?.map((row) => ({
    playerId: row.playerId,
    name: row.name,
    place: row.place,
    keys: row.keys,
    coins: row.coins,
    hits: row.hits,
    total: row.total,
    minigameWins: row.minigameWins,
    duelWins: row.duelWins,
    duelLosses: row.duelLosses,
    duelDraws: row.duelDraws,
    winner: row.winner,
  }));
  const visibleRows = revealsStage || !viewerId ? rows : rows?.filter((row) => row.playerId === viewerId);
  const last = finale.attempts.at(-1);
  return {
    status: finale.status,
    gate: finale.gate,
    gates: finale.gates,
    currentPlayerId: currentId,
    currentName: current?.name ?? null,
    turnEndsAt: finale.status === "lauf" ? finale.turnEndsAt : null,
    window: revealsStage && finale.status === "lauf" && !finale.retryPending
      ? { start: finale.windowStart, end: finale.windowEnd }
      : null,
    order: finale.order.map((id) => {
      const player = room.players.find((entry) => entry.id === id);
      return {
        playerId: id,
        name: player?.name ?? "Jemand",
        keys: player ? totalKeys(room.keys[id]) : 0,
        hits: finale.attempts.filter((attempt) => attempt.playerId === id && attempt.hit).length,
        bestOffsetMs: (() => {
          const hitOffsets = finale.attempts
            .filter((attempt) => attempt.playerId === id && attempt.hit)
            .map((attempt) => attempt.offsetMs);
          return hitOffsets.length > 0 ? Math.min(...hitOffsets) : null;
        })(),
        hasMarker: Boolean(player && (room.inventory[id] ?? []).includes("schleusenmarke")),
        isCurrent: id === currentId,
      };
    }),
    lastAttempt: last
      ? {
          playerId: last.playerId,
          name: room.players.find((player) => player.id === last.playerId)?.name ?? "Jemand",
          gate: last.gate,
          hit: last.hit,
          auto: last.auto,
        }
      : null,
    retryPending: finale.retryPending,
    retryUsed: Boolean(viewerId && finale.retryUsed.includes(viewerId)),
    currentHasMarker: Boolean(current && (room.inventory[current.id] ?? []).includes("schleusenmarke")),
    result: ranking && rows
      ? {
          rows: visibleRows ?? [],
          winnerNames: finale.result?.winnerNames ?? [],
          tiedTop: (finale.result?.winnerIds.length ?? 0) > 1,
          solution: finale.result?.solution ?? "",
        }
      : null,
  };
}

export function publicRoom(
  room: Room,
  audience: Audience,
  now: number = Date.now(),
  viewerId: string | null = null,
): PublicRoom {
  const nameOf = (id: string | null) =>
    id === null ? null : (playerById(room, id)?.name ?? "Jemand");

  let quiz: PublicQuizState | null = null;
  if (room.game === "quiz") {
    const question = room.questions[room.index] ?? null;
    quiz = {
      index: room.index,
      total: room.questions.length,
      category: question?.category ?? "",
      difficulty: question?.difficulty ?? "",
      question: question?.question ?? "",
      answers: question?.answers ?? [],
      revealed: room.revealed,
      correct: room.revealed ? (question?.correct ?? null) : null,
      explanation: room.revealed ? (question?.explanation ?? null) : null,
      counts: room.revealed
        ? (question?.answers.map(
            (_, index) => room.answers.filter((answer) => answer.choice === index).length,
          ) ?? null)
        : null,
      answeredIds: room.answers.map((answer) => answer.playerId),
      scores: room.scores,
      lastPoints: room.lastPoints,
    };
  }

  let reaktion: PublicReactionState | null = null;
  if (room.game === "reaktion") {
    reaktion = {
      winnerId: room.roundWinnerId,
      winnerName: nameOf(room.roundWinnerId),
      ms: room.roundMs,
      earlyNames: room.earlyIds.map((id) => nameOf(id) ?? "Jemand"),
      wins: room.wins,
      history: room.history.map((entry) => ({
        round: entry.round,
        winnerName: nameOf(entry.winnerId),
        ms: entry.ms,
        earlyNames: entry.earlyIds.map((id) => nameOf(id) ?? "Jemand"),
      })),
    };
  }

  let wer: PublicWerState | null = null;
  if (room.game === "werbinich") {
    const revealTerm = audience === "tv" || room.phase !== "frage_wer";
    wer = {
      term:
        room.term && revealTerm
          ? {
              term: room.term.term,
              category: room.term.category,
              hint: room.term.hint,
              explanation: room.term.explanation,
            }
          : null,
      guesserId: room.guesserId,
      guesserName: nameOf(room.guesserId),
      openQuestion: room.openQuestion
        ? { text: room.openQuestion.text, byName: nameOf(room.openQuestion.byId) ?? "Jemand" }
        : null,
      questions: room.questions,
      guesses: room.guesses.map((guess) => guess.text),
      solved: room.solved,
      solvedCount: room.solvedCount,
      termsDone: room.termsDone,
    };
  }

  let rallye: PublicRallyeState | null = null;
  if (room.game === "rallye") rallye = publicRallyeState(room, now);

  let hausrallye: PublicHausrallyeState | null = null;
  if (room.game === "hausrallye") {
    const station = stationById(room.stationIds[room.stationIndex]);
    const result = room.lastResult;
    hausrallye = {
      mode: room.guestMode,
      durationMs: room.durationMs,
      station: station
        ? {
            index: room.stationIndex + 1,
            total: room.totalRounds,
            id: station.id,
            name: station.name,
            prompt: station.prompt,
            example: station.example,
            kind: station.kind,
            actionLabel: station.actionLabel ?? null,
            options: station.options ? station.options.map((option) => ({ ...option })) : null,
          }
        : null,
      submittedIds: room.answers.map((answer) => answer.playerId),
      points: room.points,
      lastResult:
        result && (room.phase === "aufloesung" || room.phase === "ergebnis")
          ? {
              stationId: result.stationId,
              stationName: result.stationName,
              room: result.room,
              correctLabels: result.correctLabels,
              submitted: result.submitted,
              points: result.points,
              fastestId: result.fastestId,
              fastestName: nameOf(result.fastestId),
            }
          : null,
      winnerIds: room.winnerIds,
      winnerNames: hausrallyeWinnerNames(room),
    };
  }

  let woliegtwas: PublicPinState | null = null;
  if (room.game === "woliegtwas") {
    const isTv = audience === "tv";
    const place = room.places[room.index];
    const ownPin = viewerId ? (room.pins[viewerId] ?? null) : null;
    const submitted = Boolean(viewerId && room.submitted[viewerId]);
    const answer =
      isTv && room.phase !== "frage" && room.lastResult
        ? {
            place: room.lastResult.place,
            rows: room.lastResult.rows,
            goldNames: room.lastResult.goldNames,
          }
        : null;
    woliegtwas = {
      index: room.index,
      total: room.places.length,
      phase: room.phase === "frage" ? "frage" : room.finished ? "ergebnis" : "aufloesung",
      endsAt: room.phase === "frage" ? room.endsAt : null,
      revealEndsAt: room.revealEndsAt,
      ownPin,
      submitted,
      submittedCount: Object.values(room.submitted).filter(Boolean).length,
      totalPlayers: room.players.length,
      ownScore: viewerId ? (room.scores[viewerId] ?? 0) : null,
      canAdvance: room.phase === "aufloesung" && room.revealEndsAt !== null && now >= room.revealEndsAt,
      ...(isTv && place
        ? {
            questionImage: place.questionImage,
            altText: place.altText,
            zoomStart: place.zoomStart,
            zoomMax: place.zoomMax,
            answer,
          }
        : {}),
    };
  }

  let familieparty: PublicFamiliePartyState | null = null;
  if (room.game === "familieparty") {
    const isTv = audience === "tv";
    const spectator = viewerId
      ? ((room.spectators ?? []).find((entry) => entry.id === viewerId) ?? null)
      : null;
    const isSpectator = Boolean(spectator);
    const turn = room.players[room.turnIndex] ?? null;
    const scoped = isTv || isSpectator ? null : viewerId;
    const scopeMap = <T>(values: Record<string, T>): Record<string, T> =>
      scoped && scoped in values ? { [scoped]: values[scoped] } : scoped ? {} : values;
    const visiblePosition = positionIndex(
      scoped ? room.positions[scoped] : turn ? room.positions[turn.id] : undefined,
    );
    const current = isTv || scoped ? cityFieldByIndex(visiblePosition) : null;
    const leaders = familiePartyLeaderIds(room);
    const board =
      isTv
        ? {
            fields: CITY_FIELDS.map((field) => ({ ...field })),
            quarters: CITY_QUARTERS.map((quarter) => ({ ...quarter })),
            shortcuts: CITY_SHORTCUTS.map((shortcut) => ({ ...shortcut })),
            paths: CITY_PATHS.map((path) => ({ ...path })),
          }
        : null;
    const myTurn = Boolean(scoped && turn?.id === scoped);
    const field = scoped ? cityFieldByIndex(positionIndex(room.positions[scoped])) : null;
    const duelTargets =
      scoped && myTurn && !room.duel && !room.minigame
        ? room.players
            .filter((player) => player.id !== scoped)
            .filter(
              (player) =>
                positionIndex(room.positions[player.id]) === positionIndex(room.positions[scoped]) ||
                field?.kind === "encounter",
            )
            .map((player) => ({ id: player.id, name: player.name }))
        : [];
    const messages = room.messages
      .filter((message) => isTv || message.fromId === scoped || message.toId === scoped)
      .slice(-4)
      .map((message) => ({
        id: message.id,
        fromId: message.fromId,
        fromName: nameOf(message.fromId) ?? "Jemand",
        toId: message.toId,
        toName: nameOf(message.toId) ?? "Jemand",
        text: message.text,
        at: message.at,
      }));
    const lastField =
      isTv || (scoped && room.lastMove?.playerId === scoped) ? room.lastField : null;
    const lastRoll =
      isTv || (scoped && room.lastMove?.playerId === scoped) ? room.lastRoll : null;
    const lastMove =
      isTv || (scoped && room.lastMove?.playerId === scoped) ? room.lastMove : null;
    familieparty = {
      mode: room.mode,
      modeLabel: familiePartyModeLabel(room.mode, room.drinks),
      drinks: room.drinks,
      durationMin: room.durationMin,
      maxPlayers: room.maxPlayers,
      lastRoundDouble: room.lastRoundDouble,
      turnId: turn?.id ?? null,
      turnName: turn?.name ?? null,
      round: room.round,
      totalRounds: room.totalRounds,
      positions: Object.fromEntries(
        Object.entries(scopeMap(room.positions)).map(([id, value]) => [id, positionIndex(value)]),
      ),
      keys: scopeMap(room.keys),
      coins: scopeMap(room.coins),
      leaderIds: leaders,
      leaderNames: leaders
        .map((id) => room.players.find((player) => player.id === id)?.name)
        .filter((name): name is string => Boolean(name)),
      freeRollAvailable: Boolean(
        turn && isFamiliePartyLast(room, turn.id) && !room.freeRollUsed.includes(turn.id),
      ),
      lastRoll,
      lastMove,
      lastField,
      lastEvent: room.lastEvent,
      junction:
        room.junction && (isTv || room.junction.playerId === scoped)
          ? structuredClone(room.junction)
          : null,
      currentField: current
        ? {
            id: current.id,
            name: current.name,
            kind: current.kind,
            kindLabel: fieldKindLabel(current.kind),
            text: current.text,
            quarter: current.quarter,
          }
        : null,
      board,
      inventory: scopeMap(room.inventory),
      shop: FAMILIE_PARTY_ITEMS.map((item) => ({ ...item })),
      shopLockReason: scoped ? familiePartyShopLockReason(room, scoped) : null,
      encounter:
        isTv || (scoped && room.encounter?.playerId === scoped) ? room.encounter : null,
      lastShop: isTv || (scoped && room.lastShop?.playerId === scoped) ? room.lastShop : null,
      lastItemUse:
        isTv || (scoped && room.lastItemUse?.playerId === scoped) ? room.lastItemUse : null,
      duel: room.duel ? publicFamiliePartyDuel(room.duel, room, isTv, viewerId) : null,
      lastDuel: room.lastDuel ? publicFamiliePartyDuel(room.lastDuel, room, isTv, viewerId) : null,
      duelTargets,
      messages,
      minigame: room.minigame
        ? publicFamiliePartyMinigame(room.minigame, room, isTv, viewerId, now, isSpectator)
        : null,
      tvPlayerId: room.tvPlayerId ?? null,
      tvPlayerName: nameOf(room.tvPlayerId ?? null),
      finale: publicFamiliePartyFinale(room, isTv || isSpectator, viewerId),
      album: (room.minigameAlbum ?? []).map((entry) => ({
        round: entry.round,
        gameId: entry.gameId,
        title: entry.title,
        winnerNames: entry.winnerNames,
      })),
      practiceSeen: scoped
        ? [...new Set([...(room.practiceSeen?.[scoped] ?? []), ...familyPracticeSeen(scoped)])]
        : [],
      records: eveningRecords(room.code),
      result: publicFamiliePartyFinale(room, isTv || isSpectator, viewerId)?.result ?? null,
      myRole: isTv ? "tv" : isSpectator ? "spectator" : "player",
      spectators: (room.spectators ?? []).map((entry) => ({ id: entry.id, name: entry.name })),
      spectatorCode: room.spectatorCode ?? familiePartySpectatorCode(room.code),
      spectatorPath: `/spiele/familieparty/${room.code}/zuschauer`,
      spectatorCoins: spectator ? (room.spectatorCoins?.[spectator.id] ?? 0) : null,
      winnerIds: room.winnerIds,
      winnerNames: familiePartyWinnerNames(room),
    };
  }

  let spielabend: PublicSpielabendState | null = null;
  if (room.game === "spielabend") {
    const discipline = spielabendDisziplin(room);
    spielabend = {
      index: room.index,
      total: SPIELABEND_DISCIPLINES.length,
      discipline,
      disciplineTitle: spielabendDisziplinTitel(discipline),
      scores: room.scores,
      standings: spielabendRanking(room),
      minigame: room.minigame
        ? publicMinigameState(room.minigame, room.phase, room.minigameResult, now)
        : null,
      rallye: room.rallye ? publicRallyeState(room.rallye, now) : null,
      lastResult: room.lastResult,
      joinCode: joinCodeFor(room.code, now),
      joinExpiresAt: joinFensterEnde(now),
      podium: room.podium,
    };
  }

  return {
    code: room.code,
    game: room.game,
    now,
    hostId: room.hostId,
    players: room.players,
    phase: room.phase,
    round: room.round,
    totalRounds: room.totalRounds,
    phaseAt: room.phaseAt,
    // Beim Reaktionsduell bleibt der Startzeitpunkt geheim, sonst wäre die
    // Fairness nur eine Frage des Auslesens.
    nextAt: room.game === "reaktion" && room.phase === "warten" ? null : room.nextAt,
    finished: room.finished,
    log: room.log.slice(-5),
    ranking:
      audience === "play" && room.game === "familieparty" && viewerId
        ? ranking(room).filter((row) => row.playerId === viewerId)
        : ranking(room),
    quiz,
    reaktion,
    wer,
    rallye,
    spielabend,
    hausrallye,
    familieparty,
    woliegtwas,
  };
}

/** Eingabe einer Station; nur der Server darf diese Funktion aufrufen. */
export function answerHausrallye(
  room: Room,
  playerId: string,
  value: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "hausrallye") throw new Error("Keine Hausrallye.");
  return submitHausrallyeAnswer(room, playerId, value, now);
}

/** Gastgeber-Person darf die Auflösung/die nächste Station früher starten. */
export function skipHausrallyeRound(
  room: Room,
  actorId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "hausrallye") throw new Error("Keine Hausrallye.");
  return skipHausrallye(room, actorId, now);
}

/** FamilieParty: Würfel und Feldaktion bleiben getrennte Server-Schritte. */
export function rollFamiliePartyTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
  random?: () => number,
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return rollFamilieParty(room, playerId, now, random);
}

export function freeRollFamiliePartyTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
  random?: () => number,
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return freeRollFamilieParty(room, playerId, now, random);
}

export function resolveFamiliePartyTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return resolveFamiliePartyField(room, playerId, now);
}

export function startFamiliePartyMinigameTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return openFamiliePartyMinigame(room, playerId, now);
}

export function setPinRoomTurn(
  room: Room,
  playerId: string,
  lat: number,
  lon: number,
  now: number = Date.now(),
): Room {
  if (room.game !== "woliegtwas") throw new Error("Kein Wo-liegt-was-Raum.");
  return setPinRoom(room, playerId, { lat, lon }, now);
}

export function nextPinPlaceTurn(
  room: Room,
  actorId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "woliegtwas") throw new Error("Kein Wo-liegt-was-Raum.");
  return nextPinPlace(room, actorId, now);
}

export function inputFamiliePartyMinigameTurn(
  room: Room,
  playerId: string,
  input: FamilyMinigameInput,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return inputFamiliePartyMinigame(room, playerId, input, now);
}

export function claimFamiliePartyTvControllerTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return claimFamiliePartyTvController(room, playerId, now);
}

export function inputFamiliePartyTvMinigameTurn(
  room: Room,
  input: FamilyMinigameInput,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return inputFamiliePartyTvMinigame(room, input, now);
}

export function buyFamiliePartyItemTurn(
  room: Room,
  playerId: string,
  itemId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return buyFamiliePartyItem(room, playerId, itemId, now);
}

export function useFamiliePartyItemTurn(
  room: Room,
  playerId: string,
  itemId: string,
  now: number = Date.now(),
  options: {
    value?: number;
    targetId?: string;
    text?: string;
    route?: "main" | "shortcut";
  } = {},
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return useFamiliePartyItem(room, playerId, itemId, now, options);
}

export function challengeFamiliePartyDuelTurn(
  room: Room,
  challengerId: string,
  targetId: string,
  stake: number,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return challengeFamiliePartyDuel(room, challengerId, targetId, stake, now);
}

export function tapFamiliePartyDuelTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return tapFamiliePartyDuel(room, playerId, now);
}

export function betFamiliePartyMinigameTurn(
  room: Room,
  playerId: string,
  pickId: string,
  stake: number,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return betFamiliePartyMinigame(room, playerId, pickId, stake, now);
}

export function chooseFamiliePartyMinigameTurn(
  room: Room,
  playerId: string,
  index: number,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return chooseFamiliePartyMinigame(room, playerId, index, now);
}

export function decideFamiliePartyPracticeTurn(
  room: Room,
  playerId: string,
  decision: "ueben" | "kenne",
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return decideFamiliePartyPractice(room, playerId, decision, now);
}

export function practiceFamiliePartyMinigameTurn(
  room: Room,
  playerId: string,
  action: "nochmal" | "weiter",
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  return practiceFamiliePartyMinigame(room, playerId, action, now);
}

/** Lobby-Übung: nur die Gastgeber-Person, eine Katalogkarte, ohne Wertung. */
export function offerFamiliePartyLobbyPracticeTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.hostId !== playerId) throw new Error("Nur die Gastgeber-Person startet die Übung.");
  return offerFamiliePartyLobbyPractice(room, now);
}

/** Lobby-Rennen: dieselbe Übungsregel, aber eine Legacy-Rennstrecke. */
export function offerFamiliePartyLobbyRaceTurn(
  room: Room,
  playerId: string,
  now: number = Date.now(),
): Room {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.hostId !== playerId) throw new Error("Nur die Gastgeber-Person startet die Übung.");
  return offerFamiliePartyLobbyPractice(room, now, Math.random, "rennen");
}

export { chooseFamiliePartyJunction } from "./familieparty/logic";
export { rallyeMinigameInput } from "./rallye/logic";
export { rollRallye, RALLYE_MIN_PLAYERS, RALLYE_MAX_PLAYERS, RALLYE_MIN_ROUNDS, RALLYE_MAX_ROUNDS, RALLYE_DEFAULT_ROUNDS } from "./rallye/logic";
export { RALLYE_TILES, RALLYE_GOAL_INDEX, RALLYE_EFFECTS } from "./rallye/board";

export type {
  Audience,
  GameId,
  GamePlayer,
  QuizRoom,
  ReactionRoom,
  Room,
  SpielabendRoom,
  WerRoom,
} from "./types";
