/**
 * FamilieParty – reine Regeln. Kein Netzwerk, keine Datenbank, keine Timer.
 * Der Server entscheidet über Würfel, Zug und Feld; diese Datei bleibt testbar.
 */
import type {
  FamiliePartyDuel,
  FamiliePartyFieldResult,
  FamiliePartyFinale,
  FamiliePartyFinaleAttempt,
  FamiliePartyFinaleResultRow,
  FamiliePartyItemId,
  FamiliePartyKey,
  FamiliePartyKeys,
  FamiliePartyMinigame,
  FamiliePartyMode,
  FamiliePartyRoom,
  FamiliePartySpectator,
  FamiliePartyTempo,
  LogLine,
} from "../games/types";
import {
  baueZugSequenz,
  zugAnkunftMs,
  type ZugTempo,
} from "./zug-sequenz";
import {
  CITY_FIELDS,
  CITY_FINAL_INDEX,
  CITY_SHORTCUTS,
  cityFieldByIndex,
  cityFieldIndex,
  fieldKindLabel,
  CITY_START_NODE,
} from "./board";
import {
  BOARD_FINAL_ID,
  boardAdvance,
  boardJunctionOptions,
  boardNode,
  boardNodeAt,
  boardNodeLabel,
  boardChoiceLabel,
  boardOutgoingEdges,
  type BoardEdge,
} from "./board-graph";
import { positionIndex, positionNodeId } from "./board-position";
import { ereignisKarteGewichtet, type EreignisKarte } from "./ereignis-karten";
import { berechneAuszeichnungen } from "./auszeichnungen";
import { applyEndBonuses } from "./endbonus";
import {
  advanceLiveDuel,
  createLiveDuel,
  duelDeadline,
  markDuelReady,
  markDuelSeen,
  playDuelInput,
  type LiveDuelInputCommand,
} from "./duell-live";
import {
  HANDKARTEN_MAX_HAND,
  HANDKARTEN_START_HAND,
  handkarte,
  handkartenDeck,
  handkartenMischen,
} from "./handkarten";
import {
  FAMILIE_PARTY_ITEMS,
  familiePartyItem,
  familiePartyItemName,
  familiePartyItemPrice,
} from "./items";
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  FAMILY_MINIGAME_BETTING_MS,
  FAMILY_MINIGAME_CHOICE_MS,
  FAMILY_MINIGAME_IDS,
  FAMILY_MINIGAME_OFFER_MS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigameMetaFor,
  familyMinigameModule,
  familyMinigamePracticeMs,
  pickFamilyMinigame,
  pickFamilyMinigameChoices,
  startFamilyMinigameRun,
  type FamilyMinigameId,
  type FamilyMinigameInput,
} from "./minigames/framework";
import type {
  FamilyMinigameChoice,
  FamilyMinigameGummibandAudit,
  FamilyMinigameMode,
  FamilyMinigamePlayer,
  FamilyMinigameTeam,
} from "./minigames/types";
import type { AnyGameId } from "./minigames/catalog";
import { implementedCatalogCards } from "./minigames/deck";
import { RACE_CARDS } from "./minigames/race";
import { familyPracticeSeen, rememberFamilyPracticeSeen } from "./practice-seen";
import { writeFamilyPartyRecords } from "./records";

export const FAMILIE_PARTY_MIN_PLAYERS = 2;
export const FAMILIE_PARTY_MAX_PLAYERS = 6;
export const FAMILIE_PARTY_START_COINS = 10;
export const FAMILIE_PARTY_TALER_GAIN = 3;
export const FAMILIE_PARTY_NIGHT_LOSS = 3;
export const FAMILIE_PARTY_DEFAULT_DURATION = 20;
export const FAMILIE_PARTY_DEFAULT_ROUNDS = 7;
export const FAMILIE_PARTY_MAX_ITEMS = 3;
export const FAMILIE_PARTY_MAX_STAKE = 10;
export const FAMILIE_PARTY_BET_WINDOW_MS = 5_000;
export const FAMILIE_PARTY_MINIGAME_RUN_MS = 10_000;
export const FAMILIE_PARTY_MINIGAME_RESULT_MS = 5_000;
export const FAMILIE_PARTY_DUEL_MS = 5_000;
export const FAMILIE_PARTY_DUEL_TIE_MS = 25;
export const FAMILIE_PARTY_TICKET_STEPS = 3;
export const FAMILIE_PARTY_LAMP_BONUS = 3;
export const FAMILIE_PARTY_SLUICE_BONUS = 5;
export const FAMILIE_PARTY_ENCOUNTER_COST = 2;
export const FAMILIE_PARTY_CONSOLATION_COINS = 5;
/** Wechselgeld am Shopfeld: ein echter Wert, damit das Feld nicht leer ist. */
export const FAMILIE_PARTY_SHOP_CHANGE = 1;
/** Startgeld, wenn jemand erneut auf dem Startfeld landet. */
export const FAMILIE_PARTY_START_GELD = 2;
/** Kein einzelnes Feld darf mehr als sechs Taler auf einmal geben. */
/**
 * Obergrenze je Feld. Muss Aufhol-Bonus und doppelte letzte Runde tragen,
 * sonst schneidet der Deckel genau das Aufholen ab.
 */
export const FAMILIE_PARTY_FIELD_COIN_CAP = 9;
/** Einsatz am Duellfeld; die Begegnungsstrafe bleibt der Ersatzweg. */
export const FAMILIE_PARTY_DUEL_STAKE = 2;
/** Zoll am Neckarsteg: offen zahlt allen 1 Taler, geschlossen kassiert eine Person 4. */
export const FAMILIE_PARTY_ZOLL_OPEN = 1;
export const FAMILIE_PARTY_ZOLL_KEEPER = 4;
export const FAMILIE_PARTY_ZOLL_OTHER = 1;
/** Aufholen: ab vier Talern Rückstand gibt es auf Fundfeldern einen Taler dazu. */
/**
 * Aufhol-Bonus je Feld, wenn jemand hinten liegt. Drei Taler, damit ein
 * Rückstand von einem Feld in einem Zug wieder ausgeglichen werden kann.
 */
export const FAMILIE_PARTY_CATCHUP = 3;
/** Taler je Platz am Rundenende: 1., 2., 3., 4. */
/**
 * Auszahlung je Platz am Rundenende. Flacher als vorher, damit die Führung
 * aus der Runde nicht jede Aufholjagd im Keim erstickt.
 */
export const FAMILIE_PARTY_ROUND_PAYOUT = [8, 7, 5, 4] as const;
/** Ein Stern kostet 20 Taler und zählt am Ende doppelt. */
export const FAMILIE_PARTY_STAR_COST = 20;
/** Ein Schlüssel kostet 5 Taler und öffnet eine Abkürzung. */
export const FAMILIE_PARTY_KEY_COST = 5;
/** Bonus für die meisten Minispiel-Siege. */
export const FAMILIE_PARTY_MILESTONE_BONUS = 5;
/** Ab diesem Rückstand greift der Aufhol-Bonus (ein Feld Abstand). */
export const FAMILIE_PARTY_CATCHUP_MIN_DEFICIT = 2;
/** Kein Verlust durch eine Aktion über vier Taler. */
export const FAMILIE_PARTY_MAX_LOSS = 4;
/** Entscheidungsfenster am Zoll; danach öffnet der Kern selbst. */
export const FAMILIE_PARTY_ZOLL_WINDOW_MS = 20_000;
export const FAMILIE_PARTY_FINALE_GATES = 2;
export const FAMILIE_PARTY_FINALE_TURN_MS = 4_000;
export const FAMILIE_PARTY_FINALE_RETRY_MS = 3_000;
export const FAMILIE_PARTY_FINALE_WINDOWS = [900, 550] as const;
export const FAMILIE_PARTY_FINALE_RETRY_WINDOW = 700;
export const FAMILIE_PARTY_SPECTATOR_START_COINS = 10;
/** Ohne Wurf geht es nach dieser Zeit von selbst weiter. Kein Softlock. */
export const FAMILIE_PARTY_TURN_IDLE_MS = 30_000;
export const FAMILIE_PARTY_TURN_IDLE_FLOTT_MS = 15_000;
/** Offene Gabelungswahl; danach nimmt der Server den Hauptweg. */
export const FAMILIE_PARTY_JUNCTION_MS = 15_000;
export const FAMILIE_PARTY_JUNCTION_FLOTT_MS = 5_000;

export const FAMILIE_PARTY_ODDS = {
  leader: 1.5,
  self: 2.0,
  penultimate: 2.5,
  last: 3.0,
} as const;

export const FAMILIE_PARTY_DURATIONS = [
  { minutes: 15, rounds: 5 },
  { minutes: 20, rounds: 7 },
  { minutes: 30, rounds: 10 },
  { minutes: 60, rounds: 15 },
  { minutes: 120, rounds: 20 },
] as const;

export interface FamiliePartyConfig {
  mode: FamiliePartyMode;
  tempo: FamiliePartyTempo;
  durationMin: number;
  rounds: number;
  maxPlayers: number;
  lastRoundDouble: boolean;
  drinks: boolean;
}

export interface FamiliePartyCreateOptions {
  mode?: FamiliePartyMode;
  tempo?: FamiliePartyTempo;
  durationMin?: number;
  rounds?: number;
  maxPlayers?: number;
  lastRoundDouble?: boolean;
  drinks?: boolean;
}

export interface FamiliePartyRankingRow {
  playerId: string;
  name: string;
  guest: boolean;
  value: number;
  label: string;
}

type ScoreTuple = readonly [keys: number, position: number, coins: number];

function log(room: FamiliePartyRoom, at: number, text: string): void {
  room.log = [...room.log.slice(-5), { at, text } satisfies LogLine];
  room.updatedAt = at;
}

function coinsOf(room: FamiliePartyRoom, playerId: string): number {
  return room.coins[playerId] ?? FAMILIE_PARTY_START_COINS;
}

function addCoins(room: FamiliePartyRoom, playerId: string, amount: number): void {
  room.coins[playerId] = Math.max(0, coinsOf(room, playerId) + amount);
  merkeTalerRueckstand(room);
}

/** Hält den größten Rückstand je Person fest; daraus entsteht der Comeback-Preis. */
function merkeTalerRueckstand(room: FamiliePartyRoom): void {
  if (!room.players?.length) return;
  room.comebackMax ??= {};
  const fuehrend = Math.max(...room.players.map((player) => coinsOf(room, player.id)));
  for (const player of room.players) {
    const rueckstand = Math.max(0, fuehrend - coinsOf(room, player.id));
    room.comebackMax[player.id] = Math.max(room.comebackMax[player.id] ?? 0, rueckstand);
  }
}

function fuehrendeTaler(room: FamiliePartyRoom): number {
  return room.players.reduce((best, player) => Math.max(best, coinsOf(room, player.id)), 0);
}

function talerRueckstand(room: FamiliePartyRoom, playerId: string): number {
  return Math.max(0, fuehrendeTaler(room) - coinsOf(room, playerId));
}

/** 1 = meiste Taler; Gleichstand teilt sich denselben Rang. */
export function familiePartyTalerRang(room: FamiliePartyRoom, playerId: string): number {
  const meine = coinsOf(room, playerId);
  return 1 + room.players.filter((player) => player.id !== playerId && coinsOf(room, player.id) > meine).length;
}

/** Die ranggewichtete Ziehung gilt für den letzten und den vorletzten Platz. */
export function istFamiliePartyVorletzterOderLetzter(
  room: FamiliePartyRoom,
  playerId: string,
): boolean {
  if (room.players.length < 2) return false;
  const rang = familiePartyTalerRang(room, playerId);
  return rang > 1 && rang >= room.players.length - 1;
}

/**
 * Verlustdeckel: Strafen, Zoll, Diebstahl und Duell nehmen höchstens vier
 * Taler. Freiwillige Käufe und Wetten sind keine Verluste und laufen weiter
 * über addCoins; sie bleiben unberührt.
 */
export function verliereTaler(room: FamiliePartyRoom, playerId: string, amount: number): number {
  const betrag = Math.min(
    Math.max(0, Math.floor(amount)),
    FAMILIE_PARTY_MAX_LOSS,
    coinsOf(room, playerId),
  );
  if (betrag > 0) addCoins(room, playerId, -betrag);
  return betrag;
}

function comebackOf(room: FamiliePartyRoom, playerId: string): number {
  const max = room.comebackMax?.[playerId] ?? 0;
  return Math.max(0, max - talerRueckstand(room, playerId));
}

function inventoryOf(room: FamiliePartyRoom, playerId: string): FamiliePartyItemId[] {
  return room.inventory[playerId] ?? [];
}

function hasItem(room: FamiliePartyRoom, playerId: string, itemId: FamiliePartyItemId): boolean {
  return inventoryOf(room, playerId).includes(itemId);
}

function removeItem(room: FamiliePartyRoom, playerId: string, itemId: FamiliePartyItemId): void {
  room.inventory[playerId] = inventoryOf(room, playerId).filter((entry) => entry !== itemId);
}

function currentPlayerId(room: FamiliePartyRoom): string | null {
  return room.players[room.turnIndex]?.id ?? null;
}

function assertNoOpenOverlay(room: FamiliePartyRoom): void {
  if (room.duel) throw new Error("Erst das Duell beenden.");
  if (room.minigame) throw new Error("Erst die Glücksrunde beenden.");
  if (room.zoll && room.zoll.offen === null) throw new Error("Erst den Zoll entscheiden.");
}

function assertTurn(room: FamiliePartyRoom, playerId: string): void {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "wurf" && room.phase !== "feld") throw new Error("Jetzt ist keine Aktion möglich.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  if (currentPlayerId(room) !== playerId) throw new Error("Du bist nicht am Zug.");
}

function sortIdsByScore(room: FamiliePartyRoom, ids: string[], bestFirst: boolean): string[] {
  return [...ids].sort((a, b) => {
    const byScore = compareScore(scoreOf(room, a), scoreOf(room, b));
    return bestFirst ? -byScore : byScore;
  });
}

export function roundsForDuration(minutes: number): number {
  return FAMILIE_PARTY_DURATIONS.find((entry) => entry.minutes === minutes)?.rounds ?? FAMILIE_PARTY_DEFAULT_ROUNDS;
}

export function isFamiliePartyDuration(minutes: number): boolean {
  return FAMILIE_PARTY_DURATIONS.some((entry) => entry.minutes === minutes);
}

export function normalizeFamiliePartyConfig(
  options: FamiliePartyCreateOptions = {},
): FamiliePartyConfig {
  const durationMin = isFamiliePartyDuration(options.durationMin ?? NaN)
    ? (options.durationMin as number)
    : FAMILIE_PARTY_DEFAULT_DURATION;
  const maxPlayers = Number.isInteger(options.maxPlayers)
    ? Math.min(FAMILIE_PARTY_MAX_PLAYERS, Math.max(FAMILIE_PARTY_MIN_PLAYERS, options.maxPlayers as number))
    : FAMILIE_PARTY_MAX_PLAYERS;
  const mode =
    options.mode === "duel" || options.mode === "city" || options.mode === "guests"
      ? options.mode
      : "family";
  return {
    mode,
    tempo: options.tempo === "flott" ? "flott" : "normal",
    durationMin,
    rounds: roundsForDuration(durationMin),
    maxPlayers,
    lastRoundDouble: Boolean(options.lastRoundDouble),
    drinks: Boolean(options.drinks),
  };
}

type Tempo = ZugTempo;

function tempoOf(room: FamiliePartyRoom): Tempo {
  return room.tempo === "flott" ? "flott" : "normal";
}

function idleMs(tempo: Tempo): number {
  return tempo === "flott" ? FAMILIE_PARTY_TURN_IDLE_FLOTT_MS : FAMILIE_PARTY_TURN_IDLE_MS;
}

function junctionMs(tempo: Tempo): number {
  return tempo === "flott" ? FAMILIE_PARTY_JUNCTION_FLOTT_MS : FAMILIE_PARTY_JUNCTION_MS;
}

/** Ein neuer Zug beginnt: Uhr und Wartezeit gehören dem Server. */
function beginTurn(room: FamiliePartyRoom, now: number): void {
  room.turnStartedAt = now;
  room.turnEndsAt = 0;
  room.junctionEndsAt = 0;
  room.turnIdleEndsAt = now + idleMs(tempoOf(room));
}

/** Läuft die sichtbare Zugphase noch? Vorher gibt es keine Aktion. */
function beatLaeuft(room: FamiliePartyRoom, now: number): boolean {
  return room.turnEndsAt > 0 && now < room.turnEndsAt;
}

/** Die sichtbare Dauer eines Zuges kommt aus derselben Rechnung wie der TV. */
function setMoveBeat(
  room: FamiliePartyRoom,
  now: number,
  from: number,
  path: readonly number[],
): void {
  const seq = baueZugSequenz(
    { playerId: currentPlayerId(room) ?? "", die: room.lastRoll?.die ?? null, from, path },
    tempoOf(room),
  );
  room.turnStartedAt = now;
  room.turnEndsAt = seq ? now + seq.dauerMs : 0;
}

function mainEdgeTarget(room: FamiliePartyRoom): string | null {
  const pending = room.junction;
  if (!pending) return null;
  return (
    boardOutgoingEdges(pending.nodeId).find((edge) => !edge.shortcut)?.to ??
    pending.options[0]?.to ??
    null
  );
}

export function emptyFamiliePartyKeys(): FamiliePartyKeys {
  return { haus: 0, golden: 0, rostig: 0 };
}

/** Eigener, kurzer Zuschauer-Code; nie derselbe wie der Raumcode. */
export function familiePartySpectatorCode(code: string): string {
  const digits = Number(code.replace(/\D/g, "")) || 0;
  const candidate = String((digits + 3141) % 10_000).padStart(4, "0");
  return candidate === code ? String((Number(candidate) + 7) % 10_000).padStart(4, "0") : candidate;
}

export function totalKeys(keys: FamiliePartyKeys | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

export function familiePartyModeLabel(mode: FamiliePartyMode, drinks = false): string {
  if (mode === "duel") return "Duell";
  if (mode === "city") return "Stadtrunde";
  if (mode === "guests") return "Gästeabend";
  return "FamilieParty";
}

export function familiePartyKeysLabel(keys: FamiliePartyKeys | undefined): string {
  const value = keys ?? emptyFamiliePartyKeys();
  return `${value.haus} Haus · ${value.golden} golden · ${value.rostig} rostig`;
}

/** Alle Spielwerte, die über die Laterne entscheiden: Schlüssel, Taler, Position. */
function scoreOf(room: FamiliePartyRoom, playerId: string): ScoreTuple {
  return [
    totalKeys(room.keys[playerId]),
    room.coins[playerId] ?? FAMILIE_PARTY_START_COINS,
    positionIndex(room.positions[playerId]),
  ];
}

function compareScore(a: ScoreTuple, b: ScoreTuple): number {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function idsWithScore(room: FamiliePartyRoom, best: boolean): string[] {
  if (room.players.length === 0) return [];
  const scores = room.players.map((player) => scoreOf(room, player.id));
  const target = scores.reduce((current, score) =>
    best ? (compareScore(score, current) > 0 ? score : current) : compareScore(score, current) < 0 ? score : current,
  );
  return room.players
    .filter((player) => compareScore(scoreOf(room, player.id), target) === 0)
    .map((player) => player.id);
}

/** Bei Gleichstand teilen sich alle Führenden die Laterne. */
export function familiePartyLeaderIds(room: FamiliePartyRoom): string[] {
  return idsWithScore(room, true);
}

/** Der letzte Platz ist nur eindeutig, wenn genau eine Person hinten liegt. */
export function familiePartyLastPlaceIds(room: FamiliePartyRoom): string[] {
  return idsWithScore(room, false);
}

export function isFamiliePartyLast(room: FamiliePartyRoom, playerId: string): boolean {
  const last = familiePartyLastPlaceIds(room);
  return last.length === 1 && last[0] === playerId;
}

export function refreshFamiliePartyLeaders(room: FamiliePartyRoom): void {
  room.leaderIds = familiePartyLeaderIds(room);
}

/** Neue Person im Raum: Startwerte nur einmal setzen, Reconnect behält alles. */
export function ensureFamiliePartyPlayer(room: FamiliePartyRoom, playerId: string): void {
  if (!(playerId in room.positions)) room.positions[playerId] = CITY_START_NODE;
  if (!(playerId in room.keys)) room.keys[playerId] = emptyFamiliePartyKeys();
  if (!(playerId in room.coins)) room.coins[playerId] = FAMILIE_PARTY_START_COINS;
  if (!(playerId in room.inventory)) room.inventory[playerId] = [];
  if (!(playerId in room.lastShopRound)) room.lastShopRound[playerId] = 0;
  if (!(playerId in room.extraRolls)) room.extraRolls[playerId] = 0;
  if (!room.handCardCount) room.handCardCount = {};
  if (!(playerId in room.handCardCount)) room.handCardCount[playerId] = 0;
  if (!room.distance) room.distance = {};
  if (!(playerId in room.distance)) room.distance[playerId] = 0;
  if (!room.comebackMax) room.comebackMax = {};
  if (!(playerId in room.comebackMax)) room.comebackMax[playerId] = 0;
  if (!room.awards) room.awards = [];
  if (!(playerId in room.routeChoices)) room.routeChoices[playerId] = null;
  if (!room.minigameHistory) room.minigameHistory = [];
  if (room.minigameRound === undefined) room.minigameRound = null;
  if (!room.minigameAlbum) room.minigameAlbum = [];
  if (!room.duelRecord) room.duelRecord = {};
  if (!(playerId in room.duelRecord)) room.duelRecord[playerId] = { wins: 0, losses: 0, draws: 0 };
  if (!room.spectatorCode) room.spectatorCode = familiePartySpectatorCode(room.code);
  if (!room.spectators) room.spectators = [];
  if (!room.spectatorCoins) room.spectatorCoins = {};
  if (room.finale === undefined) room.finale = null;
  if (!room.leaderIds.includes(playerId)) refreshFamiliePartyLeaders(room);
}

/** Zuschauer ohne Konto und ohne Figur; niemals Teil der Spielerliste. */
export function joinFamiliePartySpectator(
  room: FamiliePartyRoom,
  spectator: Omit<FamiliePartySpectator, "joinedAt">,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.players.some((player) => player.id === spectator.id)) {
    throw new Error("Du spielst bereits mit.");
  }
  if (!room.spectatorCode) room.spectatorCode = familiePartySpectatorCode(room.code);
  if (!room.spectators) room.spectators = [];
  if (!room.spectatorCoins) room.spectatorCoins = {};
  const existing = room.spectators.find((entry) => entry.id === spectator.id);
  if (existing) {
    existing.name = spectator.name;
    return room;
  }
  room.spectators.push({ ...spectator, joinedAt: now });
  if (!(spectator.id in room.spectatorCoins)) {
    room.spectatorCoins[spectator.id] = FAMILIE_PARTY_SPECTATOR_START_COINS;
  }
  room.lastEvent = `${spectator.name} schaut zu und kann wetten.`;
  log(room, now, room.lastEvent);
  return room;
}

function spectatorCoinsOf(room: FamiliePartyRoom, spectatorId: string): number {
  return room.spectatorCoins[spectatorId] ?? FAMILIE_PARTY_SPECTATOR_START_COINS;
}

function isSpectator(room: FamiliePartyRoom, playerId: string): boolean {
  return (room.spectators ?? []).some((spectator) => spectator.id === playerId);
}

function zeroPlayerState(room: FamiliePartyRoom): void {
  room.positions = Object.fromEntries(room.players.map((player) => [player.id, CITY_START_NODE]));
  room.keys = Object.fromEntries(room.players.map((player) => [player.id, emptyFamiliePartyKeys()]));
  room.coins = Object.fromEntries(
    room.players.map((player) => [player.id, FAMILIE_PARTY_START_COINS]),
  );
  room.inventory = Object.fromEntries(room.players.map((player) => [player.id, []]));
  room.lastShopRound = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.extraRolls = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.hand = Object.fromEntries(room.players.map((player) => [player.id, []]));
  room.sterne = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.lastStarRound = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.lastKeyRound = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.lastPayout = null;
  room.handDeck = [];
  room.handAbgelegt = [];
  room.handReveal = null;
  room.handSchutz = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.handZollfrei = Object.fromEntries(room.players.map((player) => [player.id, false]));
  room.handSchritte = Object.fromEntries(room.players.map((player) => [player.id, 0]));
  room.routeChoices = Object.fromEntries(room.players.map((player) => [player.id, null]));
  room.junction = null;
  room.freeRollUsed = [];
  room.winnerIds = [];
  room.leaderIds = room.players.map((player) => player.id);
  room.lastShop = null;
  room.lastItemUse = null;
  room.encounter = null;
  room.messages = [];
  room.duel = null;
  room.lastDuel = null;
  room.minigame = null;
  room.minigameHistory = [];
  room.minigameRound = null;
  room.minigameAlbum = [];
  room.lastCard = null;
  room.eventDeckIndex = 0;
  room.sluicePaid = [];
  room.skipTurns = {};
  room.lastSkip = null;
  room.zoll = null;
  room.duelRecord = Object.fromEntries(
    room.players.map((player) => [player.id, { wins: 0, losses: 0, draws: 0 }]),
  );
  room.spectatorCoins = Object.fromEntries(
    (room.spectators ?? []).map((spectator) => [spectator.id, FAMILIE_PARTY_SPECTATOR_START_COINS]),
  );
  room.finale = null;
  room.endBonuses = [];
  room.endBonusesAt = null;
}

/** Startet eine Runde. Nur die Gastgeber-Person, zwei bis vier Spieler. */
export function startFamilieParty(
  room: FamiliePartyRoom,
  actorId: string,
  now: number,
): FamiliePartyRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet FamilieParty.");
  if (room.phase !== "lobby") throw new Error("FamilieParty läuft bereits.");
  if (room.players.length < FAMILIE_PARTY_MIN_PLAYERS) {
    throw new Error(`FamilieParty braucht mindestens ${FAMILIE_PARTY_MIN_PLAYERS} Spieler.`);
  }
  if (room.players.length > room.maxPlayers) throw new Error("Der Raum ist voll.");

  const next = structuredClone(room);
  // Ein offenes Lobby-Übungsangebot fällt beim Start weg, es ist keine Runde.
  if (next.minigame?.fieldId === "lobby") {
    next.minigame = null;
    next.minigameRound = 0;
  }
  const config = normalizeFamiliePartyConfig({
    mode: next.mode,
    tempo: next.tempo,
    durationMin: next.durationMin,
    maxPlayers: next.maxPlayers,
    lastRoundDouble: next.lastRoundDouble,
    drinks: next.drinks,
  });
  next.mode = config.mode;
  next.tempo = config.tempo;
  next.durationMin = config.durationMin;
  next.totalRounds = config.rounds;
  next.round = 1;
  next.turnIndex = 0;
  next.phase = "wurf";
  next.finished = false;
  next.phaseAt = now;
  next.nextAt = null;
  next.lastRoll = null;
  next.lastMove = null;
  next.lastField = null;
  next.lastEvent = "Die Stadtkarte liegt bereit – die erste Person würfelt.";
  zeroPlayerState(next);
  next.handDeck = handkartenMischen(handkartenDeck(), handkartenSeed(next));
  for (const player of next.players) {
    for (let index = 0; index < HANDKARTEN_START_HAND; index += 1) zieheHandkarte(next, player.id);
  }
  beginTurn(next, now);
  log(
    next,
    now,
    `${familiePartyModeLabel(next.mode, next.drinks)}: ${next.totalRounds} Runden, ${next.players.length} Spieler.`,
  );
  return next;
}

function applyField(
  room: FamiliePartyRoom,
  playerId: string,
  now: number,
  shortcut: string | null,
): FamiliePartyFieldResult {
  const field = cityFieldByIndex(positionIndex(room.positions[playerId])) ?? CITY_FIELDS[0];
  const doubled = room.round >= Math.max(1, room.totalRounds - 4);
  let reward: string | null = null;
  let card: EreignisKarte | null = null;
  let gummiband: FamiliePartyFieldResult["gummiband"] = null;
  const coinsBefore = coinsOf(room, playerId);
  const keysBefore = totalKeys(room.keys[playerId]);
  room.lastCard = null;

  if (field.effect === "taler") {
    const deficit = talerRueckstand(room, playerId);
    const behind = deficit >= FAMILIE_PARTY_CATCHUP_MIN_DEFICIT;
    const aufholen = behind ? FAMILIE_PARTY_CATCHUP : 0;
    gummiband = {
      behind,
      deficit,
      rank: familiePartyTalerRang(room, playerId),
      bonus: aufholen,
    };
    const roh = FAMILIE_PARTY_TALER_GAIN * (doubled ? 2 : 1) + aufholen;
    const amount = Math.min(FAMILIE_PARTY_FIELD_COIN_CAP, roh);
    addCoins(room, playerId, amount);
    reward = `Du bekommst ${amount} Taler${aufholen > 0 ? " (Aufholen)" : ""}.`;
  } else if (field.effect === "start") {
    addCoins(room, playerId, FAMILIE_PARTY_START_GELD);
    reward = `Startgeld: Du bekommst ${FAMILIE_PARTY_START_GELD} Taler.`;
  } else if (field.effect === "gabelung") {
    // Der Zustand ist die Wahl selbst; sie öffnet direkt nach der Landung.
    reward = "Du wählst den Weg.";
  } else if (field.effect === "zoll") {
    // Der Wendepunkt: die Entscheidung gilt für alle und wird erst danach bezahlt.
    room.zoll = {
      playerId,
      name: room.players.find((player) => player.id === playerId)?.name ?? "Jemand",
      offen: null,
      at: now,
      text: null,
    };
    room.nextAt = now + FAMILIE_PARTY_ZOLL_WINDOW_MS;
    room.phaseAt = now;
    reward = "Du entscheidest: Brücke öffnen oder schließen.";
  } else if (field.effect === "nacht") {
    const verloren = verliereTaler(room, playerId, FAMILIE_PARTY_NIGHT_LOSS);
    reward = `Die Nacht kostet dich ${verloren} Taler.`;
  }

  if (field.kind === "key" && field.key) {
    const current = room.keys[playerId] ?? emptyFamiliePartyKeys();
    room.keys[playerId] = { ...current, [field.key]: current[field.key] + 1 };
    const schluesselText =
      field.key === "haus"
        ? "Hausschlüssel"
        : field.key === "golden"
          ? "goldenen Schlüssel"
          : "rostigen Schlüssel";
    reward = `Du bekommst 1 ${schluesselText}.`;
  } else if (field.kind === "sluice") {
    // Einmal pro Partie und Person; sonst wäre das letzte Feld eine Talerquelle.
    const paid = (room.sluicePaid ??= []);
    if (!paid.includes(playerId)) {
      paid.push(playerId);
      addCoins(room, playerId, FAMILIE_PARTY_SLUICE_BONUS);
      reward = `Die Schleuse gibt dir ${FAMILIE_PARTY_SLUICE_BONUS} Taler.`;
    } else {
      reward = "Den Schleusenbonus hast du schon bezahlt.";
    }
  } else if (field.kind === "encounter") {
    // Das Duell ist die Wirkung; die Begegnung bleibt der Ersatzweg, wenn
    // niemand zahlungsfähig ist oder nur eine Person mitspielt.
    const target = room.players[(room.turnIndex + 1) % room.players.length];
    const bezahlt = (id: string) => coinsOf(room, id) >= FAMILIE_PARTY_DUEL_STAKE;
    if (target && target.id !== playerId && bezahlt(playerId) && bezahlt(target.id)) {
      room.duel = createLiveDuel(
        playerId,
        target.id,
        FAMILIE_PARTY_DUEL_STAKE,
        positionIndex(room.positions[playerId]),
        now,
      );
      room.nextAt = room.duel.readyEndsAt;
      reward = `Du forderst ${target.name}: Best of 3, Einsatz ${FAMILIE_PARTY_DUEL_STAKE} Taler.`;
    } else {
      room.encounter = {
        playerId,
        fieldId: field.id,
        amount: FAMILIE_PARTY_ENCOUNTER_COST,
      };
      reward = `Die Begegnung kostet dich ${FAMILIE_PARTY_ENCOUNTER_COST} Taler oder ein Armband.`;
    }
  } else if (field.kind === "event") {
    // Kein totes Feld: Die Karte wirkt sofort. Wer hinten liegt, zieht stärker.
    const drawn = ereignisKarteGewichtet(
      room.eventDeckIndex ?? 0,
      istFamiliePartyVorletzterOderLetzter(room, playerId),
    );
    room.eventDeckIndex = (room.eventDeckIndex ?? 0) + 1;
    room.lastCard = drawn;
    card = drawn;
    if (drawn.wirkung === "taler" || drawn.wirkung === "bonus") {
      addCoins(room, playerId, drawn.betrag);
    } else if (drawn.wirkung === "strafe") {
      verliereTaler(room, playerId, drawn.betrag);
    } else if (drawn.wirkung === "schluessel") {
      const current = room.keys[playerId] ?? emptyFamiliePartyKeys();
      room.keys[playerId] = { ...current, rostig: current.rostig + drawn.betrag };
    } else if (drawn.wirkung === "aussetzen") {
      // Der nächste eigene Zug fällt aus; der Kern führt die Liste.
      const skip = (room.skipTurns ??= {});
      skip[playerId] = (skip[playerId] ?? 0) + Math.max(1, drawn.betrag);
    } else {
      // Position: eine Kante vor, ohne neue Feldaktion.
      const cursor = positionNodeId(room.positions[playerId]);
      const outgoing = boardOutgoingEdges(cursor);
      const edge = outgoing.find((entry) => !entry.shortcut) ?? outgoing[0];
      if (edge) {
        room.positions[playerId] = edge.to;
        room.distance ??= {};
        room.distance[playerId] = (room.distance[playerId] ?? 0) + 1;
      }
    }
    reward = `Du ziehst die Karte „${drawn.title}“.`;
  } else if (field.kind === "shop") {
    addCoins(room, playerId, FAMILIE_PARTY_SHOP_CHANGE);
    reward = `Der Shop ist offen: +${FAMILIE_PARTY_SHOP_CHANGE} Taler Wechselgeld.`;
  }

  const result: FamiliePartyFieldResult = {
    fieldId: field.id,
    name: field.name,
    kind: field.kind,
    quarter: field.quarter,
    text: field.text,
    key: field.key ?? null,
    reward,
    doubled,
    shortcut,
    coinDelta: coinsOf(room, playerId) - coinsBefore,
    keyDelta: totalKeys(room.keys[playerId]) - keysBefore,
    gummiband,
    card,
  };
  room.lastField = result;
  refreshFamiliePartyLeaders(room);
  return result;
}

/** Löst das Feld am aktuellen Ort aus. Ein Einstieg für Dev, Simulation und Test. */
export function applyFamiliePartyField(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  shortcut: string | null = null,
): FamiliePartyFieldResult {
  return applyField(room, playerId, now, shortcut);
}

function setJunction(
  room: FamiliePartyRoom,
  playerId: string,
  remainingSteps: number,
  now: number,
): void {
  const nodeId = positionNodeId(room.positions[playerId]);
  const options = boardJunctionOptions(nodeId);
  if (!options) throw new Error("Keine Gabelung an dieser Position.");
  room.junction = {
    playerId,
    nodeId,
    remainingSteps,
    options: options.map((edge) => ({
      to: edge.to,
      label: boardChoiceLabel(edge.to),
      shortcut: edge.shortcut,
      cost: edge.cost,
    })),
  };
  room.phase = "gabelung";
  const tempo = tempoOf(room);
  const schritte = room.lastMove?.path.length ?? 0;
  room.turnStartedAt = now;
  room.turnEndsAt = now + zugAnkunftMs(schritte, tempo);
  room.junctionEndsAt = room.turnEndsAt + junctionMs(tempo);
  const name = room.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  room.lastEvent = `${name} steht an der Gabelung ${boardNodeLabel(nodeId)}: Ziel wählen.`;
  log(room, now, room.lastEvent);
}

function takeGraphEdge(
  room: FamiliePartyRoom,
  playerId: string,
  edge: BoardEdge,
  path: number[],
  mitSchluessel = false,
): string | null {
  const schluessel =
    mitSchluessel && edge.cost > 0 && (room.keys[playerId]?.haus ?? 0) > 0;
  if (edge.cost > 0 && !schluessel && coinsOf(room, playerId) < edge.cost) {
    throw new Error(`Diese Abkürzung kostet ${edge.cost} Taler.`);
  }
  if (edge.cost > 0 && !schluessel) addCoins(room, playerId, -edge.cost);
  if (schluessel) {
    room.keys[playerId] = {
      ...emptyFamiliePartyKeys(),
      ...room.keys[playerId],
      haus: (room.keys[playerId]?.haus ?? 0) - 1,
    };
  }
  room.positions[playerId] = edge.to;
  room.distance ??= {};
  room.distance[playerId] = (room.distance[playerId] ?? 0) + 1;
  path.push(boardNode(edge.to)?.index ?? 0);
  return edge.shortcut ? edge.label ?? `Abkürzung nach ${boardNodeLabel(edge.to)}` : null;
}

function finishMove(
  room: FamiliePartyRoom,
  playerId: string,
  now: number,
  random: () => number,
  shortcut: string | null,
  from: number,
  path: number[],
): FamiliePartyRoom {
  const to = positionIndex(room.positions[playerId]);
  room.lastMove = { playerId, from, to, steps: path.length, path, shortcut };
  setMoveBeat(room, now, from, path);
  const result = applyFamiliePartyField(room, playerId, now, shortcut);
  room.phase = "feld";
  room.junction = null;
  if (
    result.kind === "event" &&
    !room.minigame &&
    !room.duel &&
    room.minigameRound !== room.round
  ) {
    startFamiliePartyMinigame(room, result.fieldId, now, random, "feld", undefined, {
      practice: true,
      choice: true,
    });
    return room;
  }
  if (boardJunctionOptions(positionNodeId(room.positions[playerId]))) {
    // Exakt auf der Gabelung gelandet: Feld zählt, die Wahl gilt für den
    // nächsten Zug.
    setJunction(room, playerId, 0, now);
    return room;
  }
  const player = room.players.find((entry) => entry.id === playerId);
  const rewardText = result.reward ? ` · ${result.reward}` : "";
  const shortcutText = shortcut ? ` · Abkürzung: ${shortcut}` : "";
  log(room, now, `${player?.name ?? "Jemand"} landet auf ${result.name}${shortcutText}${rewardText}.`);
  refreshFamiliePartyLeaders(room);
  return room;
}

/** Läuft Schritt für Schritt über die Graphkanten; an Gabelungen hält es an. */
function advanceAlongGraph(
  room: FamiliePartyRoom,
  playerId: string,
  steps: number,
  now: number,
  random: () => number,
): FamiliePartyRoom {
  const from = positionIndex(room.positions[playerId]);
  const path: number[] = [];
  let shortcut: string | null = null;
  let remaining = steps;

  while (remaining > 0) {
    const cursor = positionNodeId(room.positions[playerId]);
    if (cursor === BOARD_FINAL_ID) break;
    const outgoing = boardOutgoingEdges(cursor);
    if (outgoing.length === 0) break;

    let choice: string | undefined;
    if (outgoing.length === 2) {
      const stored = room.routeChoices[playerId] ?? null;
      if (!stored) {
        room.lastMove = {
          playerId,
          from,
          to: positionIndex(cursor),
          steps: path.length,
          path,
          shortcut,
        };
        setJunction(room, playerId, remaining, now);
        return room;
      }
      if (stored === "main") choice = outgoing.find((edge) => !edge.shortcut)?.to;
      else if (stored === "shortcut") choice = outgoing.find((edge) => edge.shortcut)?.to;
      else choice = stored;
      room.routeChoices[playerId] = null;
    }

    const to = boardAdvance(cursor, choice);
    const edge = outgoing.find((entry) => entry.to === to);
    if (!edge) throw new Error(`Keine Kante von ${cursor} nach ${to}.`);
    shortcut = takeGraphEdge(room, playerId, edge, path) ?? shortcut;
    remaining -= 1;
  }

  return finishMove(room, playerId, now, random, shortcut, from, path);
}

function performMove(
  room: FamiliePartyRoom,
  playerId: string,
  die: number,
  free: boolean,
  now: number,
  random: () => number = Math.random,
): FamiliePartyRoom {
  const next = structuredClone(room);
  const player = next.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Nicht in dieser Runde.");

  const from = positionIndex(next.positions[playerId]);
  const nightArmband = hasItem(next, playerId, "bukowski") && from === 15;
  const rolled = nightArmband ? Math.max(3, die) : die;
  const leaders = familiePartyLeaderIds(next);
  const tailwind = !leaders.includes(playerId) && rolled <= 2;
  const kartenSchritte = next.handSchritte?.[playerId] ?? 0;
  if (next.handSchritte) next.handSchritte[playerId] = 0;
  const steps = rolled + (tailwind ? 1 : 0) + kartenSchritte;
  next.lastRoll = { playerId, die: rolled, steps, tailwind, free };
  next.lastMove = null;
  // Ein neuer Zug zeigt nie das Feld der vorigen Person (auch nicht an einer
  // Gabelung, an der noch kein Feld ausgelöst wurde).
  next.lastField = null;
  next.lastCard = null;
  next.handReveal = null;
  const moved = advanceAlongGraph(next, playerId, steps, now, random);
  const tailwindText = tailwind ? " · Aufwind +1" : "";
  const kartenText = kartenSchritte ? ` · Karte +${kartenSchritte}` : "";
  log(
    moved,
    now,
    `${player.name} würfelt ${die}${tailwindText}${kartenText} und zieht ${steps} ${steps === 1 ? "Feld" : "Felder"}.`,
  );
  return moved;
}

function rollDie(random: () => number): number {
  return Math.min(6, Math.max(1, 1 + Math.floor(random() * 6)));
}

function handkartenSeed(room: FamiliePartyRoom): number {
  let hash = 2_166_136_261;
  for (const zeichen of `${room.code}:${room.round}:${room.turnIndex}`) {
    hash = Math.imul(hash ^ zeichen.charCodeAt(0), 16_777_619);
  }
  return hash >>> 0;
}

/**
 * Zieht eine Karte, bis die Hand voll ist. Ist der Stapel leer, kommen die
 * ausgespielten Karten zurück. Ohne freie Karte bleibt die Hand kurz.
 */
export function zieheHandkarte(room: FamiliePartyRoom, playerId: string): void {
  room.hand ??= {};
  if (!room.hand[playerId]) room.hand[playerId] = [];
  // Gäste spielen ohne Kartenhand; ihre Taler und Felder bleiben unberührt.
  if (room.players.find((player) => player.id === playerId)?.guest) return;
  if (room.hand[playerId].length >= HANDKARTEN_MAX_HAND) return;
  if (room.handDeck.length === 0) {
    const quelle = room.handAbgelegt.length > 0 ? room.handAbgelegt : handkartenDeck();
    room.handAbgelegt = [];
    room.handDeck = handkartenMischen(quelle, handkartenSeed(room) + room.round * 97);
  }
  const id = room.handDeck.pop();
  if (id) room.hand[playerId].push(id);
}

export interface HandkartenZug {
  /** Nur bei Karten mit Ziel „person“ nötig. */
  targetId?: string | null;
}

/**
 * Spielt eine geheime Aktionskarte. Jede Prüfung läuft vor dem Klonen; eine
 * ungültige Aktion wirft und lässt den Raum unverändert.
 */
export function playHandCard(
  room: FamiliePartyRoom,
  playerId: string,
  cardId: string,
  zug: HandkartenZug = {},
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  const karte = handkarte(cardId);
  if (!karte) throw new Error("Diese Karte gibt es nicht.");
  if (!(room.hand[playerId] ?? []).includes(cardId)) {
    throw new Error("Die Karte ist nicht auf deiner Hand.");
  }
  const aktuell = room.players[room.turnIndex];
  if (!aktuell || aktuell.id !== playerId) throw new Error("Du bist nicht am Zug.");
  if (room.phase === "gabelung" || room.phase === "finale" || room.phase === "ergebnis") {
    throw new Error("Jetzt ist keine Karte möglich.");
  }
  assertNoOpenOverlay(room);
  if (room.encounter) throw new Error("Erst die Begegnung abschließen.");
  if (beatLaeuft(room, now)) throw new Error("Die Zuganimation läuft noch.");
  if (karte.zeit === "vorwurf") {
    if (room.phase !== "wurf") throw new Error("Diese Karte spielst du vor dem Wurf.");
  } else {
    if (room.phase !== "feld") throw new Error("Diese Karte spielst du nach dem Wurf.");
    if (room.lastMove?.playerId !== playerId) throw new Error("Nach dem Wurf gehört das Feld dir.");
    if (room.junction) throw new Error("Erst die Gabelung wählen.");
  }

  const zielId = zug.targetId ?? null;
  if (karte.ziel === "person") {
    if (!zielId || zielId === playerId) throw new Error("Wähle eine andere Person.");
    if (!room.players.some((player) => player.id === zielId)) {
      throw new Error("Diese Person ist nicht im Spiel.");
    }
  } else if (karte.ziel === "selbst" && zielId && zielId !== playerId) {
    throw new Error("Diese Karte zielt auf dich.");
  } else if (karte.ziel === "alle" && zielId) {
    throw new Error("Diese Karte zielt auf alle.");
  }
  if (coinsOf(room, playerId) < karte.kosten) {
    throw new Error(`Die Karte kostet ${karte.kosten} Taler.`);
  }

  const bewegt = karte.ziel === "person" ? zielId! : playerId;
  if (karte.wirkung === "position" && karte.wert !== 0) {
    if (!boardNodeAt(positionIndex(room.positions[bewegt]) + karte.wert)) {
      throw new Error("Das Ziel liegt außerhalb der Stadtkarte.");
    }
  }

  const next = structuredClone(room);
  next.hand[playerId] = next.hand[playerId].filter((id) => id !== cardId);
  // Nach dem Ausspielen sofort eine Karte nachziehen, solange der Stapel reicht.
  if (next.handDeck.length > 0) zieheHandkarte(next, playerId);
  next.handAbgelegt.push(cardId);
  addCoins(next, playerId, -karte.kosten);
  const zielName = next.players.find((player) => player.id === bewegt)?.name ?? aktuell.name;
  let text = karte.effect;

  switch (karte.wirkung) {
    case "schritt":
      next.handSchritte[playerId] = (next.handSchritte[playerId] ?? 0) + karte.wert;
      text = `+${karte.wert} Feld beim nächsten Wurf.`;
      break;
    case "taler-geben":
      addCoins(next, playerId, karte.wert);
      text = `+${karte.wert} Taler.`;
      break;
    case "schutz":
      next.handSchutz[playerId] = (next.handSchutz[playerId] ?? 0) + 1;
      text = "Der Schutzschild steht.";
      break;
    case "zoll":
      next.handZollfrei[playerId] = true;
      text = "Die nächste Zollzahlung entfällt.";
      break;
    case "extra-wurf":
      next.extraRolls[playerId] = (next.extraRolls[playerId] ?? 0) + 1;
      text = "Ein zusätzlicher Wurf wartet.";
      break;
    case "taler-nehmen": {
      if (karte.ziel === "person") {
        if ((next.handSchutz[bewegt] ?? 0) > 0) {
          next.handSchutz[bewegt] -= 1;
          text = `${zielName} hält mit dem Schutzschild.`;
        } else {
          const betrag = verliereTaler(next, bewegt, karte.wert);
          addCoins(next, playerId, betrag);
          text = `${betrag} Taler von ${zielName}.`;
        }
      } else {
        let summe = 0;
        for (const player of next.players) {
          if (player.id === playerId) continue;
          if ((next.handSchutz[player.id] ?? 0) > 0) {
            next.handSchutz[player.id] -= 1;
            continue;
          }
          const betrag = verliereTaler(next, player.id, karte.wert);
          summe += betrag;
        }
        addCoins(next, playerId, summe);
        text = `${summe} Taler von allen.`;
      }
      break;
    }
    case "position": {
      next.distance ??= {};
      const altEigen = positionIndex(next.positions[playerId]);
      const altZiel = positionIndex(next.positions[bewegt]);
      if (karte.ziel === "person" && karte.wert === 0) {
        const eigen = next.positions[playerId];
        next.positions[playerId] = next.positions[bewegt];
        next.positions[bewegt] = eigen;
        text = `Platz mit ${zielName} getauscht.`;
      } else {
        const ziel = boardNodeAt(positionIndex(next.positions[bewegt]) + karte.wert);
        if (!ziel) throw new Error("Das Ziel liegt außerhalb der Stadtkarte.");
        next.positions[bewegt] = ziel.id;
        text =
          karte.ziel === "person"
            ? `${zielName} geht ${Math.abs(karte.wert)} Felder ${karte.wert > 0 ? "vor" : "zurück"}.`
            : `Du gehst ${karte.wert} Feld vor.`;
      }
      next.distance[playerId] =
        (next.distance[playerId] ?? 0) + Math.abs(positionIndex(next.positions[playerId]) - altEigen);
      if (bewegt !== playerId) {
        next.distance[bewegt] =
          (next.distance[bewegt] ?? 0) + Math.abs(positionIndex(next.positions[bewegt]) - altZiel);
      }
      break;
    }
  }

  next.handCardCount ??= {};
  next.handCardCount[playerId] = (next.handCardCount[playerId] ?? 0) + 1;
  next.handReveal = {
    playerId,
    name: aktuell.name,
    cardId,
    cardName: karte.name,
    text: `${aktuell.name} spielt ${karte.name}: ${text}`,
    at: now,
  };
  next.lastEvent = next.handReveal.text;
  log(next, now, next.lastEvent);
  refreshFamiliePartyLeaders(next);
  return next;
}

/** Normale Aktion am Handy: genau einmal würfeln, dann Feld auslösen. */
export function rollFamilieParty(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "wurf") throw new Error("Jetzt wird nicht gewürfelt.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  assertNoOpenOverlay(room);
  if (beatLaeuft(room, now)) throw new Error("Die Zuganimation läuft noch.");
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  return performMove(room, playerId, rollDie(random), false, now, random);
}

/**
 * Der letzte Platz bekommt einmal pro Partie einen Gratiswurf. Der Wurf ist
 * eine zusätzliche Bewegung, kein zweiter Zug: danach bleibt die Person am Zug.
 */
export function freeRollFamilieParty(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "wurf") throw new Error("Der Gratiswurf geht nur vor dem eigenen Wurf.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  assertNoOpenOverlay(room);
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  if (!isFamiliePartyLast(room, playerId)) {
    throw new Error("Der Gratiswurf gehört nur dem eindeutig letzten Platz.");
  }
  if (room.freeRollUsed.includes(playerId)) throw new Error("Gratiswurf schon verbraucht.");
  if (beatLaeuft(room, now)) throw new Error("Die Zuganimation läuft noch.");

  const next = performMove(room, playerId, rollDie(random), true, now, random);
  next.freeRollUsed = [...next.freeRollUsed, playerId];
  if (next.phase !== "gabelung") {
    next.phase = "wurf";
    if (next.minigame) next.minigame.resume = "wurf";
    next.lastEvent = `Gratiswurf von ${current.name} – danach bleibt die Person am Zug.`;
    log(next, now, next.lastEvent);
  }
  return next;
}

/**
 * Überspringt Züge, die eine Karte ausgesetzt hat. Läuft innerhalb der Runde
 * und beim Rundenwechsel über die Null; das Rundenende mit Minispiel und das
 * Finale bleiben der normalen Logik vorbehalten, damit der Kern die Wahrheit
 * behält.
 */
function skipAusgesetzte(next: FamiliePartyRoom, now: number): void {
  let guard = 0;
  let uebersprungen = false;
  while (guard < next.players.length * 2) {
    guard += 1;
    const player = next.players[next.turnIndex];
    if (!player) return;
    const rest = next.skipTurns?.[player.id] ?? 0;
    if (rest <= 0) return;
    const letzterDerRunde = next.turnIndex >= next.players.length - 1;
    const rundeEndet = next.round >= next.totalRounds || next.minigameRound === next.round;
    if (letzterDerRunde && rundeEndet) return;
    next.skipTurns[player.id] = rest - 1;
    next.lastSkip = {
      playerId: player.id,
      name: player.name,
      reason: next.lastCard?.wirkung === "aussetzen" ? next.lastCard.title : "Aussetzen",
      rest: rest - 1,
      at: now,
    };
    next.lastEvent = `${player.name} setzt aus${rest - 1 > 0 ? ` (${rest - 1} Züge offen)` : ""}.`;
    log(next, now, next.lastEvent);
    uebersprungen = true;
    next.turnIndex += 1;
    if (next.turnIndex >= next.players.length) {
      next.turnIndex = 0;
      payRoundPlacement(next, now);
      next.round += 1;
      for (const player of next.players) {
        if ((next.hand[player.id] ?? []).length < HANDKARTEN_MAX_HAND) {
          zieheHandkarte(next, player.id);
        }
      }
    }
  }
  if (uebersprungen) beginTurn(next, now);
}

/** Die eine Feldaktion: bestätigen und den Zug weitergeben. */
/** Der Server gibt das Feld erst frei, wenn der sichtbare Beat vorbei ist. */
export function resolveFamiliePartyField(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "feld") throw new Error("Es liegt kein Feld zum Abschließen vor.");
  assertNoOpenOverlay(room);
  if (room.junction) throw new Error("Erst die Gabelung wählen.");
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  if (beatLaeuft(room, now)) throw new Error("Die Feldauslösung läuft noch.");
  return resolveFieldNow(room, playerId, now);
}

function resolveFieldNow(
  room: FamiliePartyRoom,
  playerId: string,
  now: number,
): FamiliePartyRoom {
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  const next = structuredClone(room);
  next.turnEndsAt = 0;
  next.junctionEndsAt = 0;
  if (next.encounter?.playerId === playerId) {
    const cost = verliereTaler(next, playerId, next.encounter.amount);
    next.encounter = null;
    next.lastEvent = `${current.name} zahlt ${cost} Taler für die Begegnung.`;
    log(next, now, next.lastEvent);
  }
  if ((next.extraRolls[playerId] ?? 0) > 0) {
    next.extraRolls[playerId] = (next.extraRolls[playerId] ?? 0) - 1;
    next.phase = "wurf";
    next.phaseAt = now;
    next.nextAt = null;
    beginTurn(next, now);
    next.lastEvent = `Brezel: ${current.name} bekommt noch einen Wurf.`;
    log(next, now, next.lastEvent);
    refreshFamiliePartyLeaders(next);
    return next;
  }

  return weiterNachFeld(next, now);
}

/**
 * Ein Feld ist abgeschlossen: Rundenende, Minispiel oder nächste Person.
 * Der Kern hält die Reihenfolge an einer Stelle, damit Feld und Zoll gleich
 * weiterzählen.
 */
function weiterNachFeld(next: FamiliePartyRoom, now: number): FamiliePartyRoom {
  const lastPlayer = next.turnIndex >= next.players.length - 1;
  if (lastPlayer) {
    const previousRound = next.round;
    if (next.round >= next.totalRounds) {
      if (next.minigameRound === next.round) return startFamiliePartyFinale(next, now);
      // Auch die letzte Runde zahlt ihre Platzierung; daraus entsteht der
      // Endbonus „Platz 1 in der letzten Runde“.
      if (next.lastPayout?.round !== next.round) payRoundPlacement(next, now);
      startFamiliePartyMinigame(next, "rundenende", now, Math.random, "finale", undefined, { practice: true, choice: true });
      return next;
    }
    next.turnIndex = 0;
    payRoundPlacement(next, now);
    next.round += 1;
    next.phase = "wurf";
    next.phaseAt = now;
    next.nextAt = null;
    for (const player of next.players) {
      if ((next.hand[player.id] ?? []).length < HANDKARTEN_MAX_HAND) zieheHandkarte(next, player.id);
    }
    if (next.minigameRound !== previousRound) {
      startFamiliePartyMinigame(next, "rundenende", now, Math.random, "wurf", undefined, { practice: true, choice: true });
      next.minigameRound = previousRound;
      return next;
    }
    next.lastEvent = `Weiter mit ${next.players[0]?.name ?? "der ersten Person"}.`;
    log(next, now, next.lastEvent);
    beginTurn(next, now);
    skipAusgesetzte(next, now);
    return next;
  }

  next.turnIndex += 1;
  next.phase = "wurf";
  next.phaseAt = now;
  next.nextAt = null;
  next.lastEvent = `Weiter mit ${next.players[next.turnIndex]?.name ?? "der nächsten Person"}.`;
  log(next, now, next.lastEvent);
  beginTurn(next, now);
  skipAusgesetzte(next, now);
  return next;
}

/**
 * Der Zoll am Neckarsteg: eine Person entscheidet, alle spüren es.
 * Offen: alle bekommen 1 Taler zurück. Geschlossen: die entscheidende Person
 * nimmt 4 Taler, alle anderen zahlen 1.
 */
export function decideFamiliePartyZoll(
  room: FamiliePartyRoom,
  playerId: string,
  offen: boolean,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const zoll = room.zoll;
  if (!zoll || zoll.offen !== null) throw new Error("Gerade steht kein Zoll an.");
  if (zoll.playerId !== playerId) throw new Error("Nur die entscheidende Person öffnet den Zoll.");
  if (room.phase !== "feld") throw new Error("Der Zoll kommt nach der Landung.");
  if (beatLaeuft(room, now)) throw new Error("Die Feldauslösung läuft noch.");

  const next = structuredClone(room);
  const text = offen
    ? `Zoll offen: alle bekommen ${FAMILIE_PARTY_ZOLL_OPEN} Taler zurück.`
    : `Zoll zu: ${zoll.name} nimmt ${FAMILIE_PARTY_ZOLL_KEEPER} Taler, alle anderen zahlen ${FAMILIE_PARTY_ZOLL_OTHER}.`;
  for (const player of next.players) {
    const zollfrei = !offen && player.id !== playerId && next.handZollfrei?.[player.id];
    if (zollfrei && next.handZollfrei) next.handZollfrei[player.id] = false;
    const delta = offen
      ? FAMILIE_PARTY_ZOLL_OPEN
      : player.id === playerId
        ? FAMILIE_PARTY_ZOLL_KEEPER
        : zollfrei
          ? 0
          : -FAMILIE_PARTY_ZOLL_OTHER;
    if (delta < 0) verliereTaler(next, player.id, -delta);
    else addCoins(next, player.id, delta);
  }
  next.zoll = { ...zoll, offen, text, at: now };
  if (next.lastField) {
    const eigen = offen
      ? FAMILIE_PARTY_ZOLL_OPEN
      : playerId === zoll.playerId
        ? FAMILIE_PARTY_ZOLL_KEEPER
        : -FAMILIE_PARTY_ZOLL_OTHER;
    next.lastField = {
      ...next.lastField,
      reward: text,
      coinDelta: next.lastField.coinDelta + eigen,
    };
  }
  next.lastEvent = text;
  log(next, now, text);
  refreshFamiliePartyLeaders(next);
  return weiterNachFeld(next, now);
}

function finaleOrder(room: FamiliePartyRoom): string[] {
  // Kein Namens-Tiebreak: Gleiche Werte behalten die feste Spielerreihenfolge.
  return [...room.players]
    .sort((a, b) => -compareScore(scoreOf(room, a.id), scoreOf(room, b.id)))
    .map((player) => player.id);
}

function hasSchleusenmarke(room: FamiliePartyRoom, playerId: string): boolean {
  return hasItem(room, playerId, "schleusenmarke");
}

function openFinaleTurn(
  room: FamiliePartyRoom,
  now: number,
  random: () => number,
  retry = false,
): void {
  const finale = room.finale;
  if (!finale) return;
  if (finale.gate >= finale.gates) {
    resolveFamiliePartyFinale(room, now);
    return;
  }
  if (finale.turnIndex >= finale.order.length) {
    finale.gate += 1;
    finale.turnIndex = 0;
    if (finale.gate >= finale.gates) {
      resolveFamiliePartyFinale(room, now);
      return;
    }
  }
  const width = retry
    ? FAMILIE_PARTY_FINALE_RETRY_WINDOW
    : (FAMILIE_PARTY_FINALE_WINDOWS[finale.gate] ?? FAMILIE_PARTY_FINALE_RETRY_WINDOW);
  const turnMs = retry ? FAMILIE_PARTY_FINALE_RETRY_MS : FAMILIE_PARTY_FINALE_TURN_MS;
  const margin = 700;
  const latestStart = Math.max(margin, turnMs - width - margin);
  const start = now + margin + Math.floor(random() * (latestStart - margin + 1));
  finale.windowStart = start;
  finale.windowEnd = start + width;
  finale.turnStartedAt = now;
  finale.turnEndsAt = now + turnMs;
  finale.retryPending = false;
  room.phase = "finale";
  room.nextAt = finale.turnEndsAt;
  room.phaseAt = now;
  const name = room.players.find((player) => player.id === finale.order[finale.turnIndex])?.name ?? "Jemand";
  room.lastEvent = retry
    ? `${name} bekommt mit der Schleusen-Marke einen zweiten Versuch.`
    : `${name} steht am Schleusentor · ${finale.gate + 1}. Durchgang.`;
  log(room, now, room.lastEvent);
}

/** Startet das Abschlussspiel an der Schleuse Horkheim. */
export function startFamiliePartyFinale(
  room: FamiliePartyRoom,
  now: number,
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.finale && room.phase === "finale") return room;
  const next = structuredClone(room);
  next.phase = "finale";
  next.finished = false;
  next.turnEndsAt = 0;
  next.junctionEndsAt = 0;
  next.turnIdleEndsAt = 0;
  next.finale = {
    status: "lauf",
    order: finaleOrder(next),
    turnIndex: 0,
    gate: 0,
    gates: FAMILIE_PARTY_FINALE_GATES,
    attempts: [],
    retryPending: false,
    retryUsed: [],
    turnStartedAt: now,
    turnEndsAt: now,
    windowStart: 0,
    windowEnd: 0,
    result: null,
  };
  next.winnerIds = [];
  openFinaleTurn(next, now, random);
  return next;
}

function advanceFinaleTurn(room: FamiliePartyRoom, now: number): void {
  const finale = room.finale;
  if (!finale) return;
  finale.turnIndex += 1;
  finale.retryPending = false;
  openFinaleTurn(room, now, Math.random);
}

/** Ein Tipp am Schleusentor; nur die Serverzeit entscheidet über das Fenster. */
export function tapFamiliePartyFinale(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const finale = room.finale;
  if (room.phase !== "finale" || !finale || finale.status !== "lauf") {
    throw new Error("Das Finale läuft nicht.");
  }
  if (finale.order[finale.turnIndex] !== playerId) throw new Error("Du bist nicht am Schleusentor.");
  if (finale.retryPending) throw new Error("Erst die Schleusen-Marke einsetzen oder warten.");
  if (now > finale.turnEndsAt) throw new Error("Der Versuch ist vorbei.");

  const next = structuredClone(room);
  const state = next.finale!;
  const hit = now >= state.windowStart && now <= state.windowEnd;
  const center = (state.windowStart + state.windowEnd) / 2;
  state.attempts.push({
    playerId,
    gate: state.gate,
    at: now,
    hit,
    offsetMs: Math.round(Math.abs(now - center)),
    auto: false,
    retry: state.retryUsed.includes(playerId),
  });
  const name = next.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  if (hit) {
    next.lastEvent = `${name} trifft das Schleusentor.`;
    log(next, now, next.lastEvent);
    advanceFinaleTurn(next, now);
    return next;
  }
  if (hasSchleusenmarke(next, playerId) && !state.retryUsed.includes(playerId)) {
    state.retryPending = true;
    state.turnEndsAt = now + FAMILIE_PARTY_FINALE_RETRY_MS;
    state.windowStart = 0;
    state.windowEnd = 0;
    next.nextAt = state.turnEndsAt;
    next.lastEvent = `${name} verfehlt das Tor. Die Schleusen-Marke kann einen zweiten Versuch öffnen.`;
    log(next, now, next.lastEvent);
    return next;
  }
  next.lastEvent = `${name} verfehlt das Schleusentor.`;
  log(next, now, next.lastEvent);
  advanceFinaleTurn(next, now);
  return next;
}

/** Verbraucht die Schleusen-Marke genau einmal für einen zweiten Versuch. */
export function retryFamiliePartyFinale(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const finale = room.finale;
  if (room.phase !== "finale" || !finale || finale.status !== "lauf") {
    throw new Error("Das Finale läuft nicht.");
  }
  if (finale.order[finale.turnIndex] !== playerId) throw new Error("Du bist nicht am Schleusentor.");
  if (!finale.retryPending) throw new Error("Es gibt gerade keinen zweiten Versuch.");
  if (now > finale.turnEndsAt) throw new Error("Der zweite Versuch ist vorbei.");
  if (finale.retryUsed.includes(playerId)) throw new Error("Die Schleusen-Marke ist verbraucht.");
  if (!hasSchleusenmarke(room, playerId)) throw new Error("Keine Schleusen-Marke im Gepäck.");

  const next = structuredClone(room);
  const state = next.finale!;
  removeItem(next, playerId, "schleusenmarke");
  state.retryUsed.push(playerId);
  state.retryPending = false;
  addCoins(next, playerId, FAMILIE_PARTY_SLUICE_BONUS);
  next.lastEvent = `${next.players.find((player) => player.id === playerId)?.name ?? "Jemand"} löst die Schleusen-Marke für den zweiten Versuch: +${FAMILIE_PARTY_SLUICE_BONUS} Taler.`;
  openFinaleTurn(next, now, Math.random, true);
  return next;
}

function minigameWins(room: FamiliePartyRoom, playerId: string): number {
  return (room.minigameAlbum ?? []).filter((entry) => entry.winnerIds.includes(playerId)).length;
}

/**
 * Endrangliste: Schlusspunkte (Sterne doppelt, je 10 Taler ein Punkt,
 * Meilenstein-Bonus). Danach entscheidet das Finale (Treffer, Schlüssel,
 * Taler, Position, bester Abstand). Bleibt alles gleich, teilen sich alle
 * Platz 1; es gibt keinen Namens-Tiebreak.
 */
export function familiePartyFinaleRanking(room: FamiliePartyRoom): (FamiliePartyFinaleResultRow & {
  place: number;
  position: number;
  coins: number;
  stars: number;
  finalPoints: number;
  minigameWins: number;
  duelWins: number;
  duelLosses: number;
  duelDraws: number;
  winner: boolean;
})[] {
  const finale = room.finale;
  const rows = room.players.map((player) => {
    const stars = room.sterne?.[player.id] ?? 0;
    const finalPoints = familiePartyFinalPoints(room, player.id);
    const hits = finale?.attempts.filter((attempt) => attempt.playerId === player.id && attempt.hit).length ?? 0;
    const attempts = finale?.attempts.filter((attempt) => attempt.playerId === player.id) ?? [];
    const bestOffsetMs = attempts.length > 0
      ? Math.min(...attempts.filter((attempt) => attempt.hit).map((attempt) => attempt.offsetMs))
      : null;
    const keys = totalKeys(room.keys[player.id]);
    const duel = room.duelRecord?.[player.id] ?? { wins: 0, losses: 0, draws: 0 };
    return {
      playerId: player.id,
      name: player.name,
      hits,
      bestOffsetMs: Number.isFinite(bestOffsetMs) ? bestOffsetMs : null,
      keys,
      stars,
      finalPoints,
      total: finalPoints,
      position: positionIndex(room.positions[player.id]) + 1,
      coins: room.coins[player.id] ?? FAMILIE_PARTY_START_COINS,
      minigameWins: minigameWins(room, player.id),
      duelWins: duel.wins,
      duelLosses: duel.losses,
      duelDraws: duel.draws,
      place: 0,
      winner: false,
    };
  });
  rows.sort((a, b) => {
    if (a.finalPoints !== b.finalPoints) return b.finalPoints - a.finalPoints;
    if (a.hits !== b.hits) return b.hits - a.hits;
    if (a.keys !== b.keys) return b.keys - a.keys;
    if (a.coins !== b.coins) return b.coins - a.coins;
    if (a.position !== b.position) return b.position - a.position;
    if (a.bestOffsetMs !== b.bestOffsetMs) {
      if (a.bestOffsetMs === null) return 1;
      if (b.bestOffsetMs === null) return -1;
      return a.bestOffsetMs - b.bestOffsetMs;
    }
    return 0;
  });
  const gleich = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    a.finalPoints === b.finalPoints &&
    a.hits === b.hits &&
    a.keys === b.keys &&
    a.coins === b.coins &&
    a.position === b.position &&
    a.bestOffsetMs === b.bestOffsetMs;
  rows.forEach((row, index) => {
    row.place = index > 0 && gleich(row, rows[index - 1]) ? rows[index - 1].place : index + 1;
    row.winner = row.place === 1;
  });
  return rows;
}

function resolveFamiliePartyFinale(room: FamiliePartyRoom, now: number): void {
  const finale = room.finale;
  if (!finale) return;
  // Erst die Sterne-Boni, dann die Endrangliste: Die Boni zählen mit.
  room.endBonuses = applyEndBonuses(room);
  room.endBonusesAt = now;
  const ranking = familiePartyFinaleRanking(room);
  room.awards = berechneAuszeichnungen(
    ranking.map((row) => ({
      playerId: row.playerId,
      name: row.name,
      keys: row.keys,
      coins: row.coins,
      duelWins: row.duelWins,
      handCards: room.handCardCount?.[row.playerId] ?? 0,
      distance: room.distance?.[row.playerId] ?? 0,
      comeback: comebackOf(room, row.playerId),
    })),
  );
  const winnerIds = ranking.filter((row) => row.winner).map((row) => row.playerId);
  const winnerNames = winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  finale.status = "ergebnis";
  finale.result = {
    rows: ranking.map(({ playerId, name, hits, bestOffsetMs, keys, stars, finalPoints, total }) => ({
      playerId,
      name,
      hits,
      bestOffsetMs,
      keys,
      stars,
      finalPoints,
      total,
    })),
    winnerIds,
    winnerNames,
    solution: `Schleuse Horkheim: ${winnerNames.join(" & ") || "niemand"} gewinnt.`,
  };
  room.phase = "ergebnis";
  room.finished = true;
  room.phaseAt = now;
  room.nextAt = null;
  room.turnEndsAt = 0;
  room.junctionEndsAt = 0;
  room.turnIdleEndsAt = 0;
  room.winnerIds = winnerIds;
  room.lastEvent = finale.result.solution;
  refreshFamiliePartyLeaders(room);
  log(room, now, room.lastEvent);
}

export function familiePartyInventory(
  room: FamiliePartyRoom,
  playerId: string,
): FamiliePartyItemId[] {
  return [...inventoryOf(room, playerId)];
}

export function familiePartyShopLockReason(
  room: FamiliePartyRoom,
  playerId: string,
): string | null {
  if (room.phase === "lobby" || room.phase === "finale" || room.finished) return "Jetzt ist der Shop zu.";
  if (currentPlayerId(room) !== playerId) return "Kauf nur, wenn du dran bist.";
  const field = cityFieldByIndex(positionIndex(room.positions[playerId]));
  if (field?.effect !== "shop") return "Kauf nur am Shopfeld.";
  if (room.duel) return "Erst das Duell beenden.";
  if (room.minigame) return "Erst die Glücksrunde beenden.";
  if ((room.lastShopRound[playerId] ?? 0) === room.round) return "Diese Runde schon gekauft.";
  if (inventoryOf(room, playerId).length >= FAMILIE_PARTY_MAX_ITEMS) return "Gepäck voll (3 Gegenstände).";
  return null;
}

/** Ein Kauf pro Runde, höchstens drei Gegenstände, nur am eigenen Zug. */
export function buyFamiliePartyItem(
  room: FamiliePartyRoom,
  playerId: string,
  itemId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, playerId);
  assertNoOpenOverlay(room);
  const item = familiePartyItem(itemId);
  if (!item) throw new Error("Diesen Gegenstand gibt es nicht.");
  const lock = familiePartyShopLockReason(room, playerId);
  if (lock) throw new Error(lock);
  if (inventoryOf(room, playerId).includes(item.id)) throw new Error("Dieser Gegenstand ist schon im Gepäck.");
  if (coinsOf(room, playerId) < item.price) throw new Error("Zu wenig Taler.");
  if (inventoryOf(room, playerId).length >= FAMILIE_PARTY_MAX_ITEMS) {
    throw new Error("Gepäck voll (3 Gegenstände).");
  }

  const next = structuredClone(room);
  addCoins(next, playerId, -item.price);
  next.inventory[playerId] = [...inventoryOf(next, playerId), item.id];
  next.lastShopRound[playerId] = next.round;
  next.lastShop = { playerId, itemId: item.id, price: item.price, round: next.round, at: now };
  next.lastEvent = `${next.players.find((player) => player.id === playerId)?.name ?? "Jemand"} kauft ${item.name} für ${item.price} Taler.`;
  refreshFamiliePartyLeaders(next);
  log(next, now, next.lastEvent);
  return next;
}

/**
 * Rundenende: Taler nach Platzierung auf der Karte (10/7/4/2).
 * Gleichstand teilt den besseren Platz; niemand bekommt weniger als 2.
 */
export function payRoundPlacement(room: FamiliePartyRoom, now: number): void {
  const sorted = [...room.players].sort(
    (a, b) => positionIndex(room.positions[b.id]) - positionIndex(room.positions[a.id]),
  );
  const rows: { playerId: string; name: string; place: number; coins: number }[] = [];
  sorted.forEach((player, index) => {
    const sameAsBefore =
      index > 0 &&
      positionIndex(room.positions[sorted[index - 1].id]) === positionIndex(room.positions[player.id]);
    const place = sameAsBefore ? rows[index - 1].place : index + 1;
    const payout =
      FAMILIE_PARTY_ROUND_PAYOUT[
        Math.min(place - 1, FAMILIE_PARTY_ROUND_PAYOUT.length - 1)
      ] ?? 0;
    addCoins(room, player.id, payout);
    rows.push({ playerId: player.id, name: player.name, place, coins: payout });
  });
  room.lastPayout = { round: room.round, rows };
  room.lastEvent = `Runde ${room.round}: ${rows
    .map((row) => `${row.name} +${row.coins}`)
    .join(" · ")} Taler.`;
  log(room, now, room.lastEvent);
}

/** Ein Stern am Shop: 20 Taler, zählt am Ende doppelt. */
export function buyFamiliePartyStar(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, playerId);
  assertNoOpenOverlay(room);
  const lock = familiePartyShopLockReason(room, playerId);
  if (lock) throw new Error(lock);
  if (coinsOf(room, playerId) < FAMILIE_PARTY_STAR_COST) throw new Error("Zu wenig Taler.");
  const next = structuredClone(room);
  addCoins(next, playerId, -FAMILIE_PARTY_STAR_COST);
  next.sterne[playerId] = (next.sterne[playerId] ?? 0) + 1;
  next.lastStarRound[playerId] = next.round;
  next.lastShopRound[playerId] = next.round;
  next.lastEvent = `${next.players.find((player) => player.id === playerId)?.name ?? "Jemand"} kauft einen Stern für ${FAMILIE_PARTY_STAR_COST} Taler.`;
  refreshFamiliePartyLeaders(next);
  log(next, now, next.lastEvent);
  return next;
}

/** Ein Schlüssel am Shop: 5 Taler, öffnet an der Gabelung eine Abkürzung. */
export function buyFamiliePartyKey(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, playerId);
  assertNoOpenOverlay(room);
  const lock = familiePartyShopLockReason(room, playerId);
  if (lock) throw new Error(lock);
  if (coinsOf(room, playerId) < FAMILIE_PARTY_KEY_COST) throw new Error("Zu wenig Taler.");
  const next = structuredClone(room);
  addCoins(next, playerId, -FAMILIE_PARTY_KEY_COST);
  next.keys[playerId] = {
    ...emptyFamiliePartyKeys(),
    ...next.keys[playerId],
    haus: (next.keys[playerId]?.haus ?? 0) + 1,
  };
  next.lastKeyRound[playerId] = next.round;
  next.lastShopRound[playerId] = next.round;
  next.lastEvent = `${next.players.find((player) => player.id === playerId)?.name ?? "Jemand"} kauft einen Schlüssel für ${FAMILIE_PARTY_KEY_COST} Taler.`;
  refreshFamiliePartyLeaders(next);
  log(next, now, next.lastEvent);
  return next;
}

/** Schlusspunkte: Sterne doppelt, je 10 Taler ein Punkt, Bonus für die meisten Minispiel-Siege. */
export function familiePartyFinalPoints(room: FamiliePartyRoom, playerId: string): number {
  const stars = room.sterne?.[playerId] ?? 0;
  const coins = room.coins[playerId] ?? 0;
  const wins = minigameWins(room, playerId);
  const best = Math.max(0, ...room.players.map((player) => minigameWins(room, player.id)));
  const milestone = wins > 0 && wins === best ? FAMILIE_PARTY_MILESTONE_BONUS : 0;
  return stars * 2 + Math.floor(coins / 10) + milestone;
}

/** Quote nach der laufenden Rangfolge; die eigene Person bleibt bei 2,0. */
export function familiePartyOdds(
  room: FamiliePartyRoom,
  bettorId: string,
  pickId: string,
): number {
  if (bettorId === pickId) return FAMILIE_PARTY_ODDS.self;
  if (familiePartyLeaderIds(room).includes(pickId)) return FAMILIE_PARTY_ODDS.leader;
  const worstFirst = sortIdsByScore(
    room,
    room.players.map((player) => player.id),
    false,
  );
  if (worstFirst[0] === pickId) return FAMILIE_PARTY_ODDS.last;
  if (worstFirst[1] === pickId) return FAMILIE_PARTY_ODDS.penultimate;
  return FAMILIE_PARTY_ODDS.self;
}

/**
 * Moduszyklus: Runde 1 FFA, Runde 2 Team, Runde 3 Duell, dann wieder von vorn.
 * Bei zwei Personen gibt es kein Team; dort wechseln FFA und Duell.
 * So kommen Duelle und Teamkarten bei 5/7/10/15/20 Runden sicher vor.
 */
function minigameSetup(
  room: FamiliePartyRoom,
  random: () => number,
): {
  participants: FamilyMinigamePlayer[];
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
} {
  const all = room.players.map((player) => ({ id: player.id, name: player.name }));
  const count = all.length;
  const cycle = (Math.max(1, room.round) - 1) % 3;
  const mode: FamilyMinigameMode =
    count <= 1
      ? "ffa"
      : count === 2
        ? cycle === 2
          ? "duel"
          : "ffa"
        : cycle === 1
          ? "team"
          : cycle === 2
            ? "duel"
            : "ffa";

  if (mode === "duel") {
    const byCoins = [...all].sort(
      (a, b) => (room.coins[a.id] ?? FAMILIE_PARTY_START_COINS) - (room.coins[b.id] ?? FAMILIE_PARTY_START_COINS),
    );
    const participants = count === 2 ? all : byCoins.slice(0, 2);
    return {
      participants,
      mode,
      teams: Object.fromEntries(participants.map((player, index) => [player.id, index === 0 ? "rot" : "blau"])),
      teamDefinitions: [
        { id: "rot", name: participants[0]?.name ?? "Rot", playerIds: participants[0] ? [participants[0].id] : [] },
        { id: "blau", name: participants[1]?.name ?? "Blau", playerIds: participants[1] ? [participants[1].id] : [] },
      ],
    };
  }

  if (mode === "team") {
    const red = count === 3 ? [all[0], all[1]] : all.filter((_, index) => index % 2 === 0);
    const blue = count === 3 ? [all[2]] : all.filter((_, index) => index % 2 === 1);
    const teams: Record<string, string> = {};
    for (const player of red) teams[player.id] = "rot";
    for (const player of blue) teams[player.id] = "blau";
    const teamDefinitions: FamilyMinigameTeam[] = [
      { id: "rot", name: count === 3 ? "Rot" : "Rot", playerIds: red.map((player) => player.id) },
      { id: "blau", name: count === 3 ? "Solo" : "Blau", playerIds: blue.map((player) => player.id) },
    ];
    return { participants: all, mode, teams, teamDefinitions };
  }

  return { participants: all, mode: "ffa", teams: {}, teamDefinitions: [] };
}

/**
 * Übungsangebot in der Lobby: eine Karte aus dem Katalog, bevor die Partie
 * läuft. Es zählt nicht, kostet nichts und führt danach zurück in die Lobby.
 * Mit `pool: "rennen"` kommt eine Legacy-Rennstrecke – zum Steuerung lernen.
 */
export function offerFamiliePartyLobbyPractice(
  room: FamiliePartyRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
  pool: "katalog" | "rennen" = "katalog",
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "lobby") throw new Error("Üben geht in der Lobby.");
  if (room.minigame) return room;
  if (room.players.length < FAMILIE_PARTY_MIN_PLAYERS) {
    throw new Error(`Üben braucht mindestens ${FAMILIE_PARTY_MIN_PLAYERS} Personen.`);
  }
  const cards = (pool === "rennen"
    ? RACE_CARDS.map((card) => card.id as FamilyMinigameId)
    : implementedCatalogCards().map((card) => card.id as FamilyMinigameId)
  ).filter((id) => FAMILY_MINIGAME_IDS.includes(id));
  if (cards.length === 0) return room;
  const index = Math.min(cards.length - 1, Math.floor(random() * cards.length));
  const next = startFamiliePartyMinigame(room, "lobby", now, random, "wurf", cards[index], {
    practice: true,
  });
  if (!next.minigame) return room;
  // Eine Lobby-Übung ist keine Runde: sie zählt nicht in die Historie.
  next.minigameHistory = (next.minigameHistory ?? []).filter((id) => id !== cards[index]);
  next.minigameRound = 0;
  next.lastEvent = `Übungsangebot in der Lobby: ${next.minigame.title}.`;
  return next;
}

/**
 * Lobby-Übung für das Flaggschiff: dieselbe echte Bühne, dieselben Regeln,
 * aber ohne Wertung. Danach entscheidet die Gastgeber-Person: nochmal oder
 * zurück in die Lobby.
 */
export function offerFamiliePartyLobbySchleuse(
  room: FamiliePartyRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "lobby") throw new Error("Üben geht in der Lobby.");
  if (room.minigame) return room;
  if (room.players.length < FAMILIE_PARTY_MIN_PLAYERS) {
    throw new Error(`Üben braucht mindestens ${FAMILIE_PARTY_MIN_PLAYERS} Personen.`);
  }
  const next = startFamiliePartyMinigame(room, "lobby", now, random, "wurf", "schleuse-horkheim", {
    practice: true,
  });
  if (!next.minigame) return room;
  next.minigameHistory = (next.minigameHistory ?? []).filter((id) => id !== "schleuse-horkheim");
  next.minigameRound = 0;
  next.lastEvent = "Schleusen-Wärter: Übung angeboten – sechs Sekunden Entscheidung.";
  return next;
}

function closeFamiliePartyLobbyPractice(
  room: FamiliePartyRoom,
  now: number,
  text: string,
): FamiliePartyRoom {
  room.minigame = null;
  room.minigameRound = 0;
  room.phase = "lobby";
  room.phaseAt = now;
  room.nextAt = null;
  room.lastEvent = text;
  log(room, now, text);
  return room;
}

/** Startet ein echtes Minispiel; die Auswahl wiederholt sich erst nach fünf Spielen. */
export function startFamiliePartyMinigame(
  room: FamiliePartyRoom,
  fieldId: string,
  now: number,
  random: () => number = Math.random,
  resume: "wurf" | "feld" | "finale" = "feld",
  forcedGameId?: FamilyMinigameId,
  options: { practice?: boolean; choice?: boolean } = {},
): FamiliePartyRoom {
  if (room.minigame || room.duel) return room;
  const history = [...(room.minigameHistory ?? [])];
  if (history.length >= FAMILY_MINIGAME_IDS.length) history.length = 0;
  const setup = minigameSetup(room, random);
  // Nur Spiele, die den Modus können: Team und Duell brauchen ein gemeinsames
  // Ergebnis. Karte 01 und 04 sind freie Karten und bleiben im FFA-Pool.
  const poolIds = setup.mode === "ffa"
    ? FAMILY_MINIGAME_ACTIVE_IDS
    : FAMILY_MINIGAME_ACTIVE_IDS.filter((id) => familyMinigameMetaFor(id).duelCapable);
  const choiceEnabled = options.choice ?? false;
  const choiceIds = choiceEnabled
    ? pickFamilyMinigameChoices(history, random, poolIds)
    : [];
  const gameId = forcedGameId ?? choiceIds[0] ?? pickFamilyMinigame(history, random, poolIds);
  const offer = options.practice ?? false;
  const runStart = now + (choiceEnabled ? FAMILY_MINIGAME_CHOICE_MS : 0) + (offer ? FAMILY_MINIGAME_OFFER_MS : 0);
  const started = startFamilyMinigameRun(
    gameId,
    setup.participants,
    runStart,
    random,
    room.round,
    { mode: setup.mode, teams: setup.teams, teamDefinitions: setup.teamDefinitions },
  );
  const choices: FamilyMinigameChoice[] = choiceIds.map((id, index) => ({
    id: `choice:${index}:${id}`,
    gameId: id,
    form: familyMinigameMetaFor(id).form,
    durationMs: familyMinigameModule(id).durationMs,
    reward: setup.mode === "duel" ? "duell" : "punkte",
  }));
  const chooserId = room.players[room.turnIndex]?.id ?? room.hostId;
  const minigame: FamiliePartyMinigame = {
    id: `mg:${now}:${room.round}:${gameId}`,
    gameId,
    title: choiceEnabled ? "Kartenwahl" : started.run.title,
    fieldId,
    mode: setup.mode,
    teams: setup.teams,
    teamDefinitions: setup.teamDefinitions,
    status: choiceEnabled ? "auswahl" : offer ? "angebot" : "wetten",
    choiceEndsAt: choiceEnabled ? now + FAMILY_MINIGAME_CHOICE_MS : null,
    chooserId: choiceEnabled ? chooserId : null,
    choices,
    chosenIndex: null,
    practiceOffer: offer,
    offerEndsAt: choiceEnabled ? null : offer ? now + FAMILY_MINIGAME_OFFER_MS : null,
    knownIds: [],
    practiceRun: null,
    practiceResult: null,
    practiceGoal: familyMinigameMetaFor(gameId).goal,
    startsAt: now,
    bettingEndsAt: started.bettingEndsAt,
    countdownEndsAt: started.countdownEndsAt,
    endsAt: started.endsAt,
    run: started.run,
    scores: {},
    ranking: setup.participants.map((player) => player.id),
    awards: {},
    bets: [],
    consolationIds: [],
    resultAt: null,
    resume,
    evaluation: null,
    tv: null,
    phone: null,
    recordLine: null,
    newRecordIds: [],
  };
  room.minigame = minigame;
  if (!choiceEnabled) room.minigameHistory = [...history, gameId];
  room.minigameRound = room.round;
  room.nextAt = minigame.choiceEndsAt ?? minigame.offerEndsAt ?? minigame.bettingEndsAt;
  room.lastEvent = choiceEnabled
    ? `${room.players[room.turnIndex]?.name ?? "Die aktive Person"} wählt eine von drei Karten.`
    : offer
      ? `${minigame.title}: Erst üben? 6 Sekunden Entscheidung, dann Wetten.`
      : `${minigame.title}: 5 Sekunden Wetten, dann Countdown und Aufgabe.`;
  log(room, now, room.lastEvent);
  return room;
}

/** 1-aus-3: nur die aktive Person; Timeout nimmt Karte 1. */
export function chooseFamiliePartyMinigame(
  room: FamiliePartyRoom,
  playerId: string,
  index: number,
  now: number = Date.now(),
  options: { timeout?: boolean } = {},
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const game = room.minigame;
  if (!game || game.status !== "auswahl") throw new Error("Gerade wird keine Karte gewählt.");
  if (!options.timeout && game.chooserId !== playerId) {
    throw new Error("Nur die aktive Person wählt.");
  }
  if (!options.timeout && game.choiceEndsAt !== null && now > game.choiceEndsAt) {
    throw new Error("Die Wahl ist vorbei.");
  }
  const choice = game.choices[index];
  if (!choice) throw new Error("Diese Karte gibt es nicht.");

  const next = structuredClone(room);
  const current = next.minigame!;
  const setup = { mode: current.mode, teams: current.teams, teamDefinitions: current.teamDefinitions };
  const offer = current.practiceOffer;
  const runStart = now + (offer ? FAMILY_MINIGAME_OFFER_MS : 0);
  const started = startFamilyMinigameRun(
    choice.gameId,
    current.run.players,
    runStart,
    Math.random,
    room.round,
    setup,
  );
  current.gameId = choice.gameId;
  current.title = started.run.title;
  current.run = started.run;
  current.chosenIndex = index;
  current.choiceEndsAt = null;
  current.status = offer ? "angebot" : "wetten";
  current.offerEndsAt = offer ? now + FAMILY_MINIGAME_OFFER_MS : null;
  current.bettingEndsAt = started.bettingEndsAt;
  current.countdownEndsAt = started.countdownEndsAt;
  current.endsAt = started.endsAt;
  current.practiceGoal = familyMinigameMetaFor(choice.gameId).goal;
  current.bets = [];
  current.ranking = current.run.players.map((player) => player.id);
  next.minigameHistory = [...(next.minigameHistory ?? []), choice.gameId];
  next.nextAt = current.offerEndsAt ?? current.bettingEndsAt;
  next.lastEvent = `${current.title}: Karte ${index + 1} gewählt.${offer ? " Erst üben?" : " Wetten, dann Aufgabe."}`;
  log(next, now, next.lastEvent);
  return next;
}

/** Übungsangebot: „üben“ startet dieselbe Bühne, „kenne ich“ merkt nur. */
export function decideFamiliePartyPractice(
  room: FamiliePartyRoom,
  playerId: string,
  decision: "ueben" | "kenne",
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.duel) throw new Error("Erst das Duell beenden.");
  const game = room.minigame;
  if (!game || game.status !== "angebot") throw new Error("Gerade wird keine Übung angeboten.");
  if (now > (game.offerEndsAt ?? now)) throw new Error("Das Übungsangebot ist vorbei.");
  if (!game.ranking.includes(playerId)) throw new Error("Du bist nicht in diesem Minispiel.");

  const next = structuredClone(room);
  const current = next.minigame!;
  if (decision === "kenne") {
    current.knownIds = [...new Set([...current.knownIds, playerId])];
    const allKnown = current.ranking.every((id) => current.knownIds.includes(id));
    if (allKnown && current.fieldId === "lobby") {
      return closeFamiliePartyLobbyPractice(next, now, "Alle kennen die Karte – zurück in die Lobby.");
    }
    if (allKnown) {
      // Nicht bis zum Angebotsende warten: Die Wetten bekommen ihre vollen
      // fünf Sekunden ab jetzt, nicht den Rest eines verschobenen Fensters.
      const real = startFamilyMinigameRun(
        current.gameId,
        current.run.players,
        now,
        Math.random,
        room.round,
        { mode: current.mode, teams: current.teams, teamDefinitions: current.teamDefinitions },
      );
      current.status = "wetten";
      current.offerEndsAt = null;
      current.run = real.run;
      current.startsAt = now;
      current.bettingEndsAt = real.bettingEndsAt;
      current.countdownEndsAt = real.countdownEndsAt;
      current.endsAt = real.endsAt;
      next.nextAt = real.bettingEndsAt;
      next.lastEvent = `${current.title}: Alle kennen es – Wetten, dann Aufgabe.`;
      log(next, now, next.lastEvent);
    }
    return next;
  }

  const practice = startFamilyMinigameRun(
    current.gameId,
    current.run.players,
    now - FAMILY_MINIGAME_BETTING_MS,
    Math.random,
    room.round,
    {
      mode: current.mode,
      teams: current.teams,
      teamDefinitions: current.teamDefinitions,
      durationMs: familyMinigamePracticeMs(current.gameId),
      practice: true,
    },
  );
  current.status = "uebung";
  current.offerEndsAt = null;
  current.practiceRun = practice.run;
  current.practiceResult = null;
  current.countdownEndsAt = practice.countdownEndsAt;
  current.endsAt = practice.endsAt;
  next.nextAt = practice.endsAt;
  next.lastEvent = `${current.title}: Übung · zählt nicht.`;
  log(next, now, next.lastEvent);
  return next;
}

/** „Nochmal üben“ startet die Übungsrunde neu; „Weiter“ bestätigt nur die Host-Person. */
export function practiceFamiliePartyMinigame(
  room: FamiliePartyRoom,
  playerId: string,
  action: "nochmal" | "weiter" | "ueberspringen",
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.duel) throw new Error("Erst das Duell beenden.");
  const game = room.minigame;
  if (!game || game.status !== "uebung") throw new Error("Gerade läuft keine Übung.");
  if ((action === "weiter" || action === "ueberspringen") && room.hostId !== playerId) {
    throw new Error("Weiter bestätigt die Gastgeber-Person am TV.");
  }
  if (action === "weiter" && !game.practiceResult) throw new Error("Die Übungsrunde läuft noch.");

  const next = structuredClone(room);
  const current = next.minigame!;
  if (action === "nochmal") {
    const practice = startFamilyMinigameRun(
      current.gameId,
      current.run.players,
      now - FAMILY_MINIGAME_BETTING_MS,
      Math.random,
      room.round,
      {
        mode: current.mode,
        teams: current.teams,
        teamDefinitions: current.teamDefinitions,
        durationMs: familyMinigamePracticeMs(current.gameId),
        practice: true,
      },
    );
    current.practiceRun = practice.run;
    current.practiceResult = null;
    current.countdownEndsAt = practice.countdownEndsAt;
    current.endsAt = practice.endsAt;
    next.nextAt = practice.endsAt;
    next.lastEvent = `${current.title}: Nochmal üben.`;
    log(next, now, next.lastEvent);
    return next;
  }

  if (current.fieldId === "lobby") {
    return closeFamiliePartyLobbyPractice(next, now, "Übung beendet – die Lobby wartet.");
  }

  const real = startFamilyMinigameRun(
    current.gameId,
    current.run.players,
    now,
    Math.random,
    room.round,
    { mode: current.mode, teams: current.teams, teamDefinitions: current.teamDefinitions },
  );
  current.status = "wetten";
  current.practiceRun = null;
  current.practiceResult = null;
  current.run = real.run;
  current.startsAt = now;
  current.bettingEndsAt = real.bettingEndsAt;
  current.countdownEndsAt = real.countdownEndsAt;
  current.endsAt = real.endsAt;
  current.bets = [];
  next.nextAt = real.bettingEndsAt;
  next.lastEvent = `${current.title}: ${action === "ueberspringen" ? "Übung übersprungen" : "Weiter"} – jetzt zählt es. 5 Sekunden Wetten.`;
  log(next, now, next.lastEvent);
  return next;
}

/** Einsatz 1 bis 10 Taler; Schlüssel werden nie angefasst. */
export function betFamiliePartyMinigame(
  room: FamiliePartyRoom,
  playerId: string,
  pickId: string,
  stake: number,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const game = room.minigame;
  if (!game || game.status !== "wetten") throw new Error("Die Wettrunde ist nicht offen.");
  if (now >= game.bettingEndsAt) throw new Error("Das Wettfenster ist zu.");
  if (game.mode === "duel" && game.ranking.includes(playerId)) {
    throw new Error("Im Duell wetten die anderen.");
  }
  if (!room.players.some((player) => player.id === playerId) && !isSpectator(room, playerId)) {
    throw new Error("Nicht in dieser Runde.");
  }
  if (!game.ranking.includes(pickId)) throw new Error("Auf diese Person kann nicht gewettet werden.");
  if (!Number.isInteger(stake) || stake < 1 || stake > FAMILIE_PARTY_MAX_STAKE) {
    throw new Error("Einsatz muss zwischen 1 und 10 Talern liegen.");
  }
  if (game.bets.some((bet) => bet.playerId === playerId)) throw new Error("Du hast schon gewettet.");
  const spectator = isSpectator(room, playerId);
  if (spectator ? spectatorCoinsOf(room, playerId) < stake : coinsOf(room, playerId) < stake) {
    throw new Error("Zu wenig Taler.");
  }

  const next = structuredClone(room);
  next.spectatorCoins ??= {};
  if (spectator) {
    next.spectatorCoins[playerId] = spectatorCoinsOf(next, playerId) - stake;
  } else {
    addCoins(next, playerId, -stake);
  }
  next.minigame!.bets.push({
    playerId,
    pickId,
    stake,
    odds: familiePartyOdds(next, playerId, pickId),
    payout: null,
  });
  const name =
    next.players.find((player) => player.id === playerId)?.name ??
    next.spectators.find((entry) => entry.id === playerId)?.name ??
    "Jemand";
  const pick = next.players.find((player) => player.id === pickId)?.name ?? "Jemand";
  next.lastEvent = `${name} setzt ${stake} Taler auf ${pick}.`;
  refreshFamiliePartyLeaders(next);
  log(next, now, next.lastEvent);
  return next;
}

/** Eingabe aus dem Handy; der Server prüft Zeitfenster und Spielzustand. */
export function inputFamiliePartyMinigame(
  room: FamiliePartyRoom,
  playerId: string,
  input: FamilyMinigameInput,
  now: number = Date.now(),
  channel: "phone" | "tv" = "phone",
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const game = room.minigame;
  if (!game || (game.status !== "lauf" && game.status !== "uebung")) {
    throw new Error("Gerade läuft kein Minispiel.");
  }
  if (!game.ranking.includes(playerId)) throw new Error("Du bist nicht in diesem Minispiel.");
  if (channel === "phone" && room.tvPlayerId === playerId) {
    throw new Error("Du steuerst dieses Rennen am TV.");
  }
  if (channel === "tv" && room.tvPlayerId !== playerId) {
    throw new Error("Diese Person steuert nicht am TV.");
  }
  const next = structuredClone(room);
  if (game.status === "uebung" && next.minigame!.practiceRun) {
    next.minigame!.practiceRun = applyFamilyMinigameInput(
      next.minigame!.practiceRun!,
      playerId,
      input,
      now,
    );
    next.minigame!.endsAt = next.minigame!.practiceRun.endsAt;
    next.nextAt = next.minigame!.practiceRun.endsAt;
  } else {
    next.minigame!.run = applyFamilyMinigameInput(game.run, playerId, input, now);
    next.minigame!.endsAt = next.minigame!.run.endsAt;
    next.nextAt = next.minigame!.run.endsAt;
  }
  next.updatedAt = now;
  const name = next.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  next.lastEvent = `${name} spielt ${game.title}.`;
  return next;
}

/** Am TV kann genau eine Person die Pfeiltasten und die Leertaste übernehmen. */
export function claimFamiliePartyTvController(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Diese Person ist nicht in der Partie.");
  }
  const next = structuredClone(room);
  next.tvPlayerId = playerId;
  const name = next.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  next.lastEvent = `${name} steuert am TV mit Pfeiltasten und Leertaste.`;
  log(next, now, next.lastEvent);
  return next;
}

/** Tastatureingabe am TV; die Serverzeit bleibt die einzige Wahrheit. */
export function inputFamiliePartyTvMinigame(
  room: FamiliePartyRoom,
  input: FamilyMinigameInput,
  now: number = Date.now(),
): FamiliePartyRoom {
  const playerId = room.tvPlayerId ?? null;
  if (!playerId) throw new Error("Am TV steuert noch niemand.");
  return inputFamiliePartyMinigame(room, playerId, input, now, "tv");
}

function resolveFamiliePartyMinigame(room: FamiliePartyRoom, now: number): void {
  const game = room.minigame;
  if (!game || game.status !== "lauf") return;
  const evaluation = evaluateFamilyMinigame(game.run, now);
  game.evaluation = evaluation;
  game.ranking = evaluation.rows.map((row) => row.playerId);
  game.awards = evaluation.awards;
  game.scores = Object.fromEntries(evaluation.rows.map((row) => [row.playerId, row.score]));
  for (const bet of game.bets) {
    if (evaluation.winnerIds.includes(bet.pickId)) {
      bet.payout = Math.floor(bet.stake * bet.odds);
      if (isSpectator(room, bet.playerId)) {
        room.spectatorCoins[bet.playerId] = spectatorCoinsOf(room, bet.playerId) + bet.payout;
      } else {
        addCoins(room, bet.playerId, bet.payout);
      }
    } else {
      bet.payout = 0;
    }
  }
  // Auch im Minispiel gilt: Wer hinten liegt, bekommt eine kleine Talerchance
  // dazu; wer führt, verliert nichts. Die Werte werden vor der Auszahlung
  // festgehalten, damit der Beleg den echten Rückstand zeigt.
  const minigameCatchup = evaluation.rows.map((row) => {
    const coinsBefore = coinsOf(room, row.playerId);
    const deficit = talerRueckstand(room, row.playerId);
    const bonus = !game.run.practice &&
      coinsBefore >= FAMILIE_PARTY_CONSOLATION_COINS &&
      deficit >= FAMILIE_PARTY_CATCHUP_MIN_DEFICIT
        ? FAMILIE_PARTY_CATCHUP
        : 0;
    return {
      playerId: row.playerId,
      behind: deficit >= FAMILIE_PARTY_CATCHUP_MIN_DEFICIT,
      deficit,
      rank: familiePartyTalerRang(room, row.playerId),
      bonus,
      coinsBefore,
      coinsAfter: coinsBefore,
    } satisfies FamilyMinigameGummibandAudit;
  });
  for (const entry of minigameCatchup) {
    addCoins(
      room,
      entry.playerId,
      (game.awards[entry.playerId] ?? 0) + entry.bonus,
    );
    entry.coinsAfter = coinsOf(room, entry.playerId);
  }
  game.gummibandAudit = game.run.practice
    ? []
    : minigameCatchup.filter((entry) => entry.bonus > 0);
  game.consolationIds = [];
  for (const player of room.players) {
    if (coinsOf(room, player.id) < FAMILIE_PARTY_CONSOLATION_COINS) {
      addCoins(room, player.id, 1);
      game.consolationIds.push(player.id);
    }
  }
  room.minigameAlbum = [
    ...(room.minigameAlbum ?? []),
    {
      round: room.round,
      gameId: game.gameId,
      title: game.title,
      playerIds: evaluation.rows.map((row) => row.playerId),
      winnerIds: [...evaluation.winnerIds],
      winnerNames: evaluation.winnerIds
        .map((id) => room.players.find((player) => player.id === id)?.name)
        .filter((name): name is string => Boolean(name)),
    },
  ];
  const records = writeFamilyPartyRecords({
    gameId: game.gameId,
    partyId: room.code,
    at: now,
    evaluation,
    practice: false,
  });
  game.recordLine = records.line;
  game.newRecordIds = records.newRecordIds;
  game.status = "ergebnis";
  game.resultAt = now;
  room.nextAt = now + FAMILIE_PARTY_MINIGAME_RESULT_MS;
  const winnerNames = evaluation.winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  room.lastEvent = `${game.title}: ${winnerNames.join(" & ") || "niemand"} gewinnt. ${evaluation.solution}`;
  refreshFamiliePartyLeaders(room);
  log(room, now, room.lastEvent);
}

function nextOverlayAt(room: FamiliePartyRoom): number | null {
  if (room.duel) return duelDeadline(room.duel);
  const game = room.minigame;
  if (!game) return null;
  if (game.status === "auswahl") return game.choiceEndsAt;
  if (game.status === "angebot") return game.offerEndsAt;
  if (game.status === "uebung") return game.practiceResult ? null : game.practiceRun?.endsAt ?? null;
  if (game.status === "wetten") return game.bettingEndsAt;
  if (game.status === "lauf") return game.endsAt;
  if (game.resultAt !== null) return game.resultAt + FAMILIE_PARTY_MINIGAME_RESULT_MS;
  return null;
}

/**
 * Die Serveruhr des Duells: Bereitschaft, Countdown, Spiel, Ergebnis, Ende.
 * Die Taler werden genau einmal gebucht, wenn das Duell entschieden ist.
 */
export function tickFamiliePartyDuel(
  room: FamiliePartyRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (!room.duel) return room;
  const deadline = duelDeadline(room.duel);
  if (deadline === null || now < deadline) return room;
  const { duel, finished } = advanceLiveDuel(room.duel, now, random);
  const next = structuredClone(room);
  next.duel = duel;
  next.nextAt = duelDeadline(duel);

  if (duel.phase === "entschieden" && !duel.settled) {
    const winnerId = duel.winnerId!;
    const loserId = duel.loserId!;
    const betrag = verliereTaler(next, loserId, duel.stake);
    addCoins(next, winnerId, betrag);
    next.duel!.settled = true;
    const winnerName = next.players.find((player) => player.id === winnerId)?.name ?? "Jemand";
    const loserName = next.players.find((player) => player.id === loserId)?.name ?? "Jemand";
    next.duel!.message =
      duel.outcome === "aufgabe"
        ? `${winnerName} gewinnt, weil ${loserName} weg ist. Einsatz: ${betrag} Taler.`
        : `${winnerName} gewinnt das Duell gegen ${loserName} und erhält ${betrag} Taler.`;
    next.duelRecord ??= {};
    const record = (id: string) =>
      (next.duelRecord[id] ??= { wins: 0, losses: 0, draws: 0 });
    record(winnerId).wins += 1;
    record(loserId).losses += 1;
    next.lastEvent = next.duel!.message;
    log(next, now, next.lastEvent);
    refreshFamiliePartyLeaders(next);
  }

  if (finished) {
    const vomDuellfeld = boardNodeAt(duel.fieldIndex)?.effect.kind === "duell";
    next.lastDuel = next.duel;
    next.duel = null;
    next.nextAt = nextOverlayAt(next);
    if (vomDuellfeld && next.phase === "feld") weiterNachFeld(next, now);
    return next;
  }
  next.updatedAt = now;
  return next;
}

/** Eine freie Herausforderung am selben Feld oder auf einem Duellfeld. */
export function challengeFamiliePartyDuel(
  room: FamiliePartyRoom,
  challengerId: string,
  targetId: string,
  stake: number,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, challengerId);
  assertNoOpenOverlay(room);
  if (beatLaeuft(room, now)) throw new Error("Die Feldauslösung läuft noch.");
  if (challengerId === targetId) throw new Error("Du kannst nicht gegen dich selbst antreten.");
  if (!room.players.some((player) => player.id === targetId)) throw new Error("Diese Person ist nicht dabei.");
  if (!Number.isInteger(stake) || stake < 1 || stake > FAMILIE_PARTY_MAX_STAKE) {
    throw new Error("Einsatz muss zwischen 1 und 10 Talern liegen.");
  }
  if (coinsOf(room, challengerId) < stake || coinsOf(room, targetId) < stake) {
    throw new Error("Beide brauchen genug Taler für den Einsatz.");
  }
  const position = positionIndex(room.positions[challengerId]);
  const field = cityFieldByIndex(position);
  const sameField = positionIndex(room.positions[targetId]) === position;
  if (!sameField && field?.kind !== "encounter") {
    throw new Error("Duell nur am selben Feld oder auf einem Begegnungsfeld.");
  }

  const next = structuredClone(room);
  next.duel = createLiveDuel(challengerId, targetId, stake, position, now);
  next.nextAt = next.duel.readyEndsAt;
  const challenger = next.players.find((player) => player.id === challengerId)?.name ?? "Jemand";
  const target = next.players.find((player) => player.id === targetId)?.name ?? "Jemand";
  next.lastEvent = `Duell: ${challenger} gegen ${target}. Best of 3 um ${stake} Taler.`;
  log(next, now, next.lastEvent);
  return next;
}

export function readyFamiliePartyDuel(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (!room.duel) throw new Error("Gerade läuft kein Duell.");
  const next = structuredClone(room);
  next.duel = markDuelReady(next.duel!, playerId, now);
  next.nextAt = duelDeadline(next.duel);
  const name = next.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  next.lastEvent = `${name} ist bereit.`;
  log(next, now, next.lastEvent);
  return next;
}

/** Eine Eingabe im Duellspiel; Zuschauer werden abgewiesen. */
export function inputFamiliePartyDuel(
  room: FamiliePartyRoom,
  playerId: string,
  command: LiveDuelInputCommand,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (!room.duel) throw new Error("Gerade läuft kein Duell.");
  const next = structuredClone(room);
  next.duel = playDuelInput(next.duel!, playerId, command, now);
  next.nextAt = duelDeadline(next.duel);
  return next;
}

/** Lebenszeichen vom Handy; hält die 20-Sekunden-Aufgabe aktuell. */
export function pingFamiliePartyDuel(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (!room.duel) return room;
  const next = structuredClone(room);
  next.duel = markDuelSeen(next.duel!, playerId, now);
  return tickFamiliePartyDuel(next, now);
}

/** Zeitgeber für Wettrunde und Duell; wird vom Server-Timer und bei jedem Lesen gerufen. */
export function openFamiliePartyMinigame(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, playerId);
  assertNoOpenOverlay(room);
  const field = cityFieldByIndex(positionIndex(room.positions[playerId]));
  if (field?.kind !== "event") throw new Error("Die Glücksrunde startet an einem Ereignisfeld.");
  return startFamiliePartyMinigame(
    room,
    field.id,
    now,
    random,
    room.phase === "wurf" ? "wurf" : "feld",
    undefined,
    { practice: true, choice: true },
  );
}

/**
 * Verkürzt den sichtbaren Beat. Nur die aktive Person oder die Gastgeber-Person.
 * Der Server schließt das Feld danach selbst ab; der Client bucht nichts.
 */
export function skipFamiliePartyPhase(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (!beatLaeuft(room, now)) return room;
  if (playerId !== currentPlayerId(room) && playerId !== room.hostId) {
    throw new Error("Nur die aktive Person oder die Gastgeber-Person überspringt den Beat.");
  }
  const next = structuredClone(room);
  next.turnEndsAt = now;
  next.lastEvent = "Zugbeat übersprungen – der Server schließt das Feld ab.";
  log(next, now, next.lastEvent);
  return advanceFamilieParty(next, now);
}

export function advanceFamilieParty(
  room: FamiliePartyRoom,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.duel) return tickFamiliePartyDuel(room, now, Math.random);
  const zollOffen = room.zoll !== null && room.zoll.offen === null && room.phase === "feld";
  const finaleLauf = room.phase === "finale" && room.finale?.status === "lauf";
  const beatAbgelaufen = room.turnEndsAt > 0 && now >= room.turnEndsAt;
  const feldOffen = room.phase === "feld" && !room.duel && !room.minigame && !zollOffen;
  // Nach einem Minispiel kehrt das Feld ohne Beat zurück; auch dann darf
  // kein Gerät die Partie anhalten.
  const feldIdleAbgelaufen =
    feldOffen &&
    room.turnEndsAt === 0 &&
    room.turnIdleEndsAt > 0 &&
    now >= room.turnIdleEndsAt;
  const junctionAbgelaufen =
    room.phase === "gabelung" && room.junctionEndsAt > 0 && now >= room.junctionEndsAt;
  const idleAbgelaufen =
    room.phase === "wurf" &&
    !room.duel &&
    !room.minigame &&
    !zollOffen &&
    room.turnIdleEndsAt > 0 &&
    now >= room.turnIdleEndsAt;
  if (
    !room.duel &&
    !room.minigame &&
    !zollOffen &&
    !finaleLauf &&
    !(feldOffen && beatAbgelaufen) &&
    !feldIdleAbgelaufen &&
    !junctionAbgelaufen &&
    !idleAbgelaufen
  ) {
    return room;
  }

  // 1. Gabelung ohne Antwort: der Server nimmt den Hauptweg.
  if (junctionAbgelaufen) {
    const pending = room.junction;
    const main = mainEdgeTarget(room);
    if (pending && main) {
      return chooseFamiliePartyJunction(room, pending.playerId, main, now);
    }
    return room;
  }

  // 2. Feld ohne Bestätigung: der Server schließt das Feld ab.
  if (feldOffen && (beatAbgelaufen || feldIdleAbgelaufen)) {
    const current = currentPlayerId(room);
    if (current) return resolveFieldNow(room, current, now);
  }

  // 3. Kein Wurf: der Server würfelt, damit die Partie weiterläuft.
  if (idleAbgelaufen) {
    const current = currentPlayerId(room);
    if (current) {
      const geweckt = structuredClone(room);
      geweckt.lastEvent = "Zeit abgelaufen – der Server würfelt.";
      log(geweckt, now, geweckt.lastEvent);
      return rollFamilieParty(geweckt, current, now, Math.random);
    }
  }

  if (zollOffen && room.zoll && now - room.zoll.at >= FAMILIE_PARTY_ZOLL_WINDOW_MS) {
    // Niemand entscheidet: der Kern öffnet die Brücke, kein Hänger.
    return decideFamiliePartyZoll(room, room.zoll.playerId, true, now);
  }
  let next = structuredClone(room);
  if (next.phase === "finale" && next.finale?.status === "lauf" && now >= next.finale.turnEndsAt) {
    const finale = next.finale;
    const playerId = finale.order[finale.turnIndex];
    if (playerId) {
      finale.attempts.push({
        playerId,
        gate: finale.gate,
        at: now,
        hit: false,
        offsetMs: 0,
        auto: true,
        retry: finale.retryPending,
      });
      next.lastEvent = `${next.players.find((player) => player.id === playerId)?.name ?? "Jemand"} fehlt – der Zug geht automatisch weiter.`;
      log(next, now, next.lastEvent);
    }
    advanceFinaleTurn(next, now);
    next.updatedAt = now;
    return next;
  }
  const game = next.minigame;
  if (game) {
    if (game.status === "auswahl" && game.choiceEndsAt !== null && now >= game.choiceEndsAt) {
      next = chooseFamiliePartyMinigame(next, game.chooserId ?? next.hostId, 0, now, { timeout: true });
      next.updatedAt = now;
      return next;
    }
    if (game.status === "angebot" && game.offerEndsAt !== null && now >= game.offerEndsAt) {
      if (game.fieldId === "lobby") {
        closeFamiliePartyLobbyPractice(next, now, "Keine Übung gewählt – zurück in die Lobby.");
        next.updatedAt = now;
        return next;
      }
      game.status = "wetten";
      game.offerEndsAt = null;
      next.nextAt = game.bettingEndsAt;
      next.lastEvent = `${game.title}: Keine Übung gewählt – die Wetten laufen.`;
      log(next, now, next.lastEvent);
    }
    if (
      game.status === "uebung" &&
      game.practiceRun &&
      !game.practiceResult &&
      now >= game.practiceRun.endsAt
    ) {
      game.practiceResult = evaluateFamilyMinigame(game.practiceRun, now);
      next.nextAt = null;
      next.lastEvent = `${game.title}: Übung vorbei – zählt nicht.`;
      log(next, now, next.lastEvent);
    }
    if (game.status === "wetten" && now >= game.bettingEndsAt) {
      game.status = "lauf";
      next.nextAt = game.endsAt;
      next.lastEvent = `${game.title}: Die Wetten sind zu – Countdown, dann Aufgabe.`;
      log(next, now, next.lastEvent);
    }
    if (game.status === "lauf" && now >= game.endsAt) {
      resolveFamiliePartyMinigame(next, now);
    }
    if (
      game.status === "ergebnis" &&
      game.resultAt !== null &&
      now >= game.resultAt + FAMILIE_PARTY_MINIGAME_RESULT_MS
    ) {
      next.minigame = null;
      next.nextAt = nextOverlayAt(next);
      if (game.resume === "finale") {
        next.phaseAt = now;
        return startFamiliePartyFinale(next, now);
      }
      next.phase = game.resume;
      next.phaseAt = now;
      beginTurn(next, now);
      next.lastEvent = `${game.title} ist vorbei – weiter.`;
      log(next, now, next.lastEvent);
    }
  }
  next.updatedAt = now;
  return next;
}

/** Item-Einsatz: jede Wirkung prüft der Server gegen den Raumzustand. */
export function useFamiliePartyItem(
  room: FamiliePartyRoom,
  playerId: string,
  itemId: string,
  now: number = Date.now(),
  options: {
    value?: number;
    targetId?: string;
    text?: string;
    route?: "main" | "shortcut";
  } = {},
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  assertTurn(room, playerId);
  assertNoOpenOverlay(room);
  const item = familiePartyItem(itemId);
  if (!item) throw new Error("Diesen Gegenstand gibt es nicht.");
  if (!hasItem(room, playerId, item.id)) throw new Error("Dieser Gegenstand ist nicht im Gepäck.");

  const next = structuredClone(room);
  const name = next.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  const setUse = (text: string) => {
    next.lastItemUse = { playerId, itemId: item.id, text, at: now };
    next.lastEvent = `${name}: ${text}`;
    refreshFamiliePartyLeaders(next);
    log(next, now, next.lastEvent);
  };

  if (item.id === "fahrkarte") {
    if (next.phase !== "wurf") throw new Error("Die Fahrkarte gilt vor dem Wurf.");
    removeItem(next, playerId, item.id);
    const moved = performMove(next, playerId, FAMILIE_PARTY_TICKET_STEPS, false, now, Math.random);
    moved.lastItemUse = { playerId, itemId: item.id, text: "Fahrkarte: 3 Felder ohne Wurf.", at: now };
    moved.lastEvent = `${name} fährt mit der Fahrkarte 3 Felder ohne Wurf.`;
    log(moved, now, moved.lastEvent);
    return moved;
  }

  if (item.id === "glueckswuerfel") {
    if (next.phase !== "wurf") throw new Error("Der Glückswürfel gilt vor dem Wurf.");
    const value = Number(options.value);
    if (!Number.isInteger(value) || value < 1 || value > 10) {
      throw new Error("Der Glückswürfel zeigt 1 bis 10.");
    }
    removeItem(next, playerId, item.id);
    const moved = performMove(next, playerId, value, false, now, Math.random);
    moved.lastItemUse = { playerId, itemId: item.id, text: `Glückswürfel: ${value} gewählt.`, at: now };
    moved.lastEvent = `${name} wählt mit dem Glückswürfel die ${value}.`;
    log(moved, now, moved.lastEvent);
    return moved;
  }

  if (item.id === "bootsschluessel") {
    if (next.phase !== "wurf") throw new Error("Der Bootsschlüssel gilt vor dem Wurf.");
    const from = positionIndex(next.positions[playerId]);
    if (from >= 7) throw new Error("Der Neckarsteg liegt hinter dir.");
    removeItem(next, playerId, item.id);
    next.positions[playerId] = positionNodeId(7);
    next.distance ??= {};
    next.distance[playerId] = (next.distance[playerId] ?? 0) + (7 - from);
    next.lastRoll = { playerId, die: 0, steps: 7 - from, tailwind: false, free: false };
    next.lastMove = {
      playerId,
      from,
      to: 7,
      steps: 7 - from,
      path: [7],
      shortcut: "Bootsschlüssel über den Neckarsteg",
    };
    applyField(next, playerId, now, "Bootsschlüssel über den Neckarsteg");
    next.phase = "feld";
    setUse("Bootsschlüssel: direkt zum Hauptbahnhof.");
    return next;
  }

  if (item.id === "taschenlampe") {
    if (next.phase !== "feld" || positionIndex(next.positions[playerId]) !== 15) {
      throw new Error("Die Taschenlampe wirkt nur am Nachtfeld Bukowski.");
    }
    removeItem(next, playerId, item.id);
    addCoins(next, playerId, FAMILIE_PARTY_LAMP_BONUS);
    const position = positionIndex(next.positions[playerId]);
    const nextShortcut =
      CITY_SHORTCUTS.find((shortcut) => cityFieldIndex(shortcut.from) >= position) ?? null;
    if (next.lastField) {
      next.lastField = {
        ...next.lastField,
        shortcut: nextShortcut?.label ?? next.lastField.shortcut,
        reward: `${next.lastField.reward ? `${next.lastField.reward} · ` : ""}Taschenlampe: +${FAMILIE_PARTY_LAMP_BONUS} Taler`,
      };
    }
    setUse(
      nextShortcut
        ? `Taschenlampe: Nachtsicht, +${FAMILIE_PARTY_LAMP_BONUS} Taler. Nächste Abkürzung: ${nextShortcut.label}.`
        : `Taschenlampe: Nachtsicht, +${FAMILIE_PARTY_LAMP_BONUS} Taler. Keine Abkürzung mehr vor dir.`,
    );
    return next;
  }

  if (item.id === "funkgeraet") {
    const targetId = options.targetId ?? "";
    const text = (options.text ?? "").trim().slice(0, 140);
    if (!text) throw new Error("Die Nachricht ist leer.");
    if (targetId === playerId) throw new Error("Du kannst dir nicht selbst funken.");
    if (!next.players.some((player) => player.id === targetId)) throw new Error("Diese Person ist nicht dabei.");
    removeItem(next, playerId, item.id);
    next.messages = [
      ...next.messages.slice(-9),
      { id: `msg:${now}:${playerId}`, fromId: playerId, toId: targetId, text, at: now, round: next.round },
    ];
    const target = next.players.find((player) => player.id === targetId)?.name ?? "Jemand";
    setUse(`Funkgerät: Nachricht an ${target}.`);
    return next;
  }

  if (item.id === "brezel") {
    if (next.phase !== "wurf") throw new Error("Die Brezel gilt vor dem Wurf.");
    removeItem(next, playerId, item.id);
    next.extraRolls[playerId] = (next.extraRolls[playerId] ?? 0) + 1;
    setUse("Brezel: +1 Wurf nach diesem Feld.");
    return next;
  }

  if (item.id === "stadtplan") {
    if (next.phase !== "wurf") throw new Error("Der Stadtplan gilt vor dem Wurf.");
    const route = options.route === "main" ? "main" : "shortcut";
    removeItem(next, playerId, item.id);
    next.routeChoices[playerId] = route;
    setUse(route === "main" ? "Stadtplan: Hauptweg gewählt." : "Stadtplan: Abkürzung gewählt.");
    return next;
  }

  if (item.id === "bukowski") {
    if (next.phase !== "feld" || next.encounter?.playerId !== playerId) {
      throw new Error("Das Armband wirkt nur bei einer Begegnung.");
    }
    removeItem(next, playerId, item.id);
    next.encounter = null;
    setUse("Bukowski-Armband: der Begegnung ausgewichen.");
    return next;
  }

  if (item.id === "schleusenmarke") {
    if (positionIndex(next.positions[playerId]) !== CITY_FINAL_INDEX) {
      throw new Error("Die Schleusen-Marke gilt erst an der Schleuse.");
    }
    removeItem(next, playerId, item.id);
    addCoins(next, playerId, FAMILIE_PARTY_SLUICE_BONUS);
    setUse(`Schleusen-Marke: Einlass gewährt, +${FAMILIE_PARTY_SLUICE_BONUS} Taler.`);
    return next;
  }

  throw new Error("Dieser Gegenstand hat keine Wirkung.");
}

export function familiePartyRanking(room: FamiliePartyRoom): FamiliePartyRankingRow[] {
  return [...room.players]
    .map((player) => {
      const value = totalKeys(room.keys[player.id]);
      const position = positionIndex(room.positions[player.id]) + 1;
      const coins = room.coins[player.id] ?? FAMILIE_PARTY_START_COINS;
      return {
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        value,
        label: `${value} Schlüssel · ${coins} Taler · Feld ${position}`,
      };
    })
    .sort((a, b) => {
      const byScore = -compareScore(scoreOf(room, a.playerId), scoreOf(room, b.playerId));
      return byScore || a.name.localeCompare(b.name, "de");
    });
}

export function familiePartyWinnerNames(room: FamiliePartyRoom): string[] {
  return room.winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

export function restartFamilieParty(
  room: FamiliePartyRoom,
  actorId: string,
  now: number,
): FamiliePartyRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet eine neue Runde.");
  const next = structuredClone(room);
  next.phase = "lobby";
  return startFamilieParty(next, actorId, now);
}

/**
 * Wegwahl an einer Gabelung. Nur die aktive Person, nur an einer echten
 * Gabelung, nur eines der beiden angebotenen Ziele.
 */
export function chooseFamiliePartyJunction(
  room: FamiliePartyRoom,
  playerId: string,
  to: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  const pending = room.junction;
  if (room.phase !== "gabelung" || !pending) throw new Error("Gerade steht keine Wegwahl an.");
  if (pending.playerId !== playerId) throw new Error("Nur die aktive Person wählt den Weg.");
  if (beatLaeuft(room, now)) throw new Error("Die Figur ist noch unterwegs.");
  if (room.junctionEndsAt > 0 && now >= room.junctionEndsAt) {
    // Zeit abgelaufen: Der Server nimmt den Hauptweg, kein Hänger.
    const main = mainEdgeTarget(room);
    if (main) to = main;
  }
  const option = pending.options.find((entry) => entry.to === to);
  if (!option) throw new Error("Dieses Ziel liegt nicht an dieser Gabelung.");
  const hatSchluessel = (room.keys[playerId]?.haus ?? 0) > 0;
  if (option.cost > 0 && !hatSchluessel && coinsOf(room, playerId) < option.cost) {
    throw new Error(`Diese Abkürzung kostet ${option.cost} Taler oder einen Schlüssel.`);
  }

  const next = structuredClone(room);
  next.junction = null;
  next.junctionEndsAt = 0;
  const player = next.players.find((entry) => entry.id === playerId);

  if (pending.remainingSteps === 0) {
    // Exakt gelandet: Die Wahl gilt für den nächsten Zug.
    next.routeChoices[playerId] = to;
    next.phase = "feld";
    next.lastEvent = `${player?.name ?? "Jemand"} wählt ${option.label} für den nächsten Zug.`;
    log(next, now, next.lastEvent);
    return next;
  }

  const edge = boardOutgoingEdges(pending.nodeId).find((entry) => entry.to === to);
  if (!edge) throw new Error("Diese Kante gibt es nicht.");
  const approach = room.lastMove?.playerId === playerId ? room.lastMove.path : [];
  const path: number[] = [];
  takeGraphEdge(next, playerId, edge, path, hatSchluessel);
  next.phase = "wurf";
  next.lastEvent = `${player?.name ?? "Jemand"} wählt ${option.label}.`;
  log(next, now, next.lastEvent);
  const moved = advanceAlongGraph(next, playerId, pending.remainingSteps - 1, now, random);
  if (moved.lastMove) {
    moved.lastMove = {
      playerId,
      from: positionIndex(pending.nodeId),
      to: positionIndex(moved.positions[playerId]),
      steps: 1 + moved.lastMove.steps,
      path: [...approach, boardNode(to)?.index ?? 0, ...moved.lastMove.path],
      shortcut: edge.shortcut ? edge.label ?? option.label : moved.lastMove.shortcut,
    };
  }
  return moved;
}

/** Merkt eine gesehene Übung im Serverzustand; schreibt keine Taler oder Schlüssel. */
export function markFamiliePartyPracticeSeen(
  room: FamiliePartyRoom,
  playerId: string,
  gameId: AnyGameId,
  now: number,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty-Runde.");
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Diese Person spielt nicht mit.");
  }
  const next = structuredClone(room);
  const seen = next.practiceSeen?.[playerId] ?? [];
  next.practiceSeen = {
    ...(next.practiceSeen ?? {}),
    [playerId]: seen.includes(gameId) ? seen : [...seen, gameId],
  };
  next.updatedAt = now;
  rememberFamilyPracticeSeen(playerId, gameId);
  return next;
}

export function familiePartyPracticeSeen(room: FamiliePartyRoom, playerId: string): AnyGameId[] {
  return [...new Set([...(room.practiceSeen?.[playerId] ?? []), ...familyPracticeSeen(playerId)])];
}
