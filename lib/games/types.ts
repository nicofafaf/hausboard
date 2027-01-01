import type { CharacterStyles } from "@/lib/characters/assets";
import type { AnyGameId } from "../familieparty/minigames/catalog";
import type { EreignisKarte } from "../familieparty/ereignis-karten";
import type { FamiliePartyAuszeichnung } from "../familieparty/auszeichnungen";

/** Typen und Katalog-Metadaten für die Spiele. */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigamePhoneTask,
  FamilyMinigameRun,
  FamilyMinigameTvView,
} from "../familieparty/minigames/types";

export type GameId =
  | "quiz"
  | "reaktion"
  | "werbinich"
  | "familieparty"
  | "woliegtwas";

export interface GameCover {
  src: string;
  srcSet: string;
  alt: string;
}

export interface GameMeta {
  id: GameId;
  title: string;
  tagline: string;
  description: string;
  rules: string[];
  duration: string;
  players: string;
  /** Ohne Bild bleibt die Karte eine reine Token-Fläche. */
  cover?: GameCover;
}

export const GAMES: Record<GameId, GameMeta> = {
  quiz: {
    id: "quiz",
    title: "Haushalts-Quiz",
    tagline: "Zehn Fragen, vier Tasten, wer zuerst richtig ist, holt mehr.",
    description:
      "Fragen aus dem echten Haushalt und neutralem Allgemeinwissen. Am TV steht die Frage, am Handy die vier Antworten.",
    rules: [
      "Zehn Fragen pro Runde, 25 Sekunden pro Frage.",
      "Richtig und zuerst: 3 Punkte, danach 2, alle weiteren 1.",
      "Falsch oder zu spät: 0 Punkte für diese Frage.",
    ],
    duration: "ca. 6 Minuten",
    players: "ab 2 Spielern",
    cover: {
      src: "/assets/games/quiz-1280.svg",
      srcSet: "/assets/games/quiz-640.svg 640w, /assets/games/quiz-1280.svg 1280w",
      alt: "Drei leere Fragekarten mit goldenem Rand auf dunklem Tisch",
    },
  },
  reaktion: {
    id: "reaktion",
    title: "Reaktionsduell",
    tagline: "Warten, dann als Erste oder Erster drücken – nicht zu früh.",
    description:
      "Der Countdown startet unregelmäßig. Wer zuerst drückt, gewinnt die Runde. Zu früh heißt: Runde verloren.",
    rules: [
      "Fünf Runden, Startzeitpunkt zufällig zwischen 2,5 und 6 Sekunden.",
      "Zu früh gedrückt: Runde verloren, klar angesagt.",
      "Zeitstempel misst der Server, nicht das Handy.",
    ],
    duration: "ca. 4 Minuten",
    players: "ab 2 Spielern",
    cover: {
      src: "/assets/games/reaktion-1280.svg",
      srcSet: "/assets/games/reaktion-640.svg 640w, /assets/games/reaktion-1280.svg 1280w",
      alt: "Zwei Hände über einem golden leuchtenden Knopf auf dunklem Tisch",
    },
  },
  werbinich: {
    id: "werbinich",
    title: "Wer bin ich?",
    tagline: "Ein Begriff am TV, Fragen und Raten am Handy.",
    description:
      "Der Begriff steht am TV, eine Person ratet am Handy. Die anderen antworten mit Ja oder Nein, bis der Begriff fällt.",
    rules: [
      "Fünf Begriffe pro Runde, pro Begriff ratet eine andere Person.",
      "Die ratende Person stellt Ja/Nein-Fragen, die anderen antworten.",
      "Keine Punkte – es zählt, wie viele Begriffe ihr gemeinsam löst.",
    ],
    duration: "ca. 8 Minuten",
    players: "ab 2 Spielern",
    cover: {
      src: "/assets/games/werbinich-1280.svg",
      srcSet: "/assets/games/werbinich-640.svg 640w, /assets/games/werbinich-1280.svg 1280w",
      alt: "Karte mit goldenem Fragezeichen und Notizzetteln im dunklen Raum",
    },
  },
  woliegtwas: {
    id: "woliegtwas",
    title: "Wo liegt was?",
    tagline: "Foto, Karte, Fahne – wer trifft den Ort am genauesten?",
    description:
      "Ein Karten-Pin über mehrere Orte: Am TV steht das Foto und die Vektorkarte, am Handy setzt jede Person ihre Fahne. Die Distanz entscheidet.",
    rules: [
      "Zwei Orte pro Partie, je 25 Sekunden für die Fahne.",
      "8/5/3/2 Punkte nach Distanz; exakt gleiche Distanzen teilen.",
      "Goldring: 25 km weltweit, 2 km in DACH, 200 m lokal – einmalig +2 Taler pro Person.",
    ],
    duration: "ca. 1 Minute",
    players: "2 bis 8 Spieler",
  },
  familieparty: {
    id: "familieparty",
    title: "FamilieParty",
    tagline: "Eine Stadt, 20 Felder, ein Abend.",
    description:
      "FamilieParty spielt in Neckarsulm und Heilbronn: Ihr zieht über die Stadtkarte, sammelt Hausschlüssel, goldene und rostige Schlüssel und trefft euch am Ende an der Schleuse Horkheim.",
    rules: [
      "Zwei bis vier Spieler, 5 bis 20 Runden – die Dauer bestimmt die Rundenzahl.",
      "Gewürfelt wird am Handy, gezogen am TV. Die Stadtkarte ist fest, mit zwei Abkürzungen.",
      "Wer führt, trägt die Laterne; Verfolger bekommen bei einer 1 oder 2 Aufwind.",
      "Die letzte Runde kann doppelt zählen. Trinkspiel ist freiwillig, Wasser zählt immer.",
    ],
    duration: "15 bis 120 Minuten",
    players: "2 bis 4 Spieler",
  },
};

export const GAME_IDS = Object.keys(GAMES) as GameId[];

export function isGameId(value: string): value is GameId {
  return (
    value === "quiz" ||
    value === "reaktion" ||
    value === "werbinich" ||
    value === "familieparty" ||
    value === "woliegtwas"
  );
}

export interface QuizQuestion {
  id: string;
  category: string;
  difficulty: string;
  question: string;
  answers: string[];
  correct: number;
  explanation: string;
}

export interface WerTerm {
  id: string;
  term: string;
  aliases: string[];
  category: string;
  hint: string;
  explanation: string;
}

export interface GamePlayer {
  id: string;
  name: string;
  guest: boolean;
  /** Figur als Seed; bei Gästen nur für diesen Abend. */
  avatarSeed?: string | null;
  /** Gewählte 3D-Teile; bei Gästen ebenso nur für diesen Abend. */
  avatarStyles?: CharacterStyles | null;
  /** Welle W3: Figur als JSON aus Reglerwerten; Gäste tragen sie nur im Raum. */
  figurJson?: string | null;
}

export type GamePhase =
  | "lobby"
  | "pin_frage"
  | "pin_aufloesung"
  | "brett"
  | "minispiel_ankuendigung"
  | "minispiel"
  | "minispiel_ergebnis"
  | "frage"
  | "aufloesung"
  | "warten"
  | "go"
  | "runde"
  | "frage_wer"
  | "geloest"
  | "auswertung"
  | "zwischenstand"
  | "station"
  | "aufloesung"
  | "wurf"
  | "feld"
  | "gabelung"
  | "finale"
  | "ergebnis";

export interface LogLine {
  at: number;
  text: string;
}

interface BaseRoom {
  code: string;
  game: GameId;
  hostId: string;
  players: GamePlayer[];
  phase: GamePhase;
  round: number;
  totalRounds: number;
  createdAt: number;
  updatedAt: number;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  log: LogLine[];
}

export interface QuizRoom extends BaseRoom {
  game: "quiz";
  questions: QuizQuestion[];
  index: number;
  answers: { playerId: string; choice: number; at: number }[];
  revealed: boolean;
  scores: Record<string, number>;
  lastPoints: Record<string, number>;
}

export interface ReactionRoom extends BaseRoom {
  game: "reaktion";
  /** Server-Zeitpunkt des Startsignals – wird nie an Clients ausgeliefert. */
  goAt: number | null;
  roundWinnerId: string | null;
  roundMs: number | null;
  earlyIds: string[];
  wins: Record<string, number>;
  history: { round: number; winnerId: string | null; ms: number | null; earlyIds: string[] }[];
}

export interface WerRoom extends BaseRoom {
  game: "werbinich";
  term: WerTerm | null;
  usedTermIds: string[];
  guesserId: string | null;
  openQuestion: { text: string; byId: string } | null;
  questions: { text: string; answer: "ja" | "nein"; byName: string }[];
  guesses: { text: string; byId: string }[];
  solved: boolean;
  solvedCount: number;
  termsDone: number;
}

export type FamiliePartyMode = "family" | "duel" | "city" | "guests";
export type FamiliePartyKey = "haus" | "golden" | "rostig";
export type FamiliePartyItemId =
  | "fahrkarte"
  | "taschenlampe"
  | "glueckswuerfel"
  | "funkgeraet"
  | "bootsschluessel"
  | "brezel"
  | "stadtplan"
  | "bukowski"
  | "schleusenmarke";

export interface FamiliePartyKeys {
  haus: number;
  golden: number;
  rostig: number;
}

export interface FamiliePartyItemDefinition {
  id: FamiliePartyItemId;
  name: string;
  price: number;
  effect: string;
  description: string;
}

export interface FamiliePartyShopPurchase {
  playerId: string;
  itemId: FamiliePartyItemId;
  price: number;
  round: number;
  at: number;
}

export interface FamiliePartyItemUse {
  playerId: string;
  itemId: FamiliePartyItemId;
  text: string;
  at: number;
}

export interface FamiliePartyMessage {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  at: number;
  round: number;
}

/** Das Live-Duell am Feld; Regeln in `lib/familieparty/duell-live.ts`. */
export type FamiliePartyDuel = import("../familieparty/duell-live").LiveDuel;

export interface FamiliePartyMinigameBet {
  playerId: string;
  pickId: string;
  stake: number;
  odds: number;
  payout: number | null;
}

export interface FamiliePartySpectator {
  id: string;
  name: string;
  joinedAt: number;
}

export interface FamiliePartyAlbumEntry {
  round: number;
  gameId: FamilyMinigameId;
  title: string;
  winnerIds: string[];
  winnerNames: string[];
  /** Alle, die diese Karte gespielt haben (für die Album-Sammlung). */
  playerIds?: string[];
}

export interface FamiliePartyDuelRecord {
  wins: number;
  losses: number;
  draws: number;
}

export interface FamiliePartyFinaleAttempt {
  playerId: string;
  gate: number;
  at: number;
  hit: boolean;
  offsetMs: number;
  auto: boolean;
  retry: boolean;
}

export interface FamiliePartyFinaleResultRow {
  playerId: string;
  name: string;
  hits: number;
  bestOffsetMs: number | null;
  keys: number;
  stars: number;
  finalPoints: number;
  total: number;
}

export interface FamiliePartyFinale {
  status: "lauf" | "ergebnis";
  /** Reihenfolge nach Schlüsseln, Taler, Position; kein Namens-Tiebreak. */
  order: string[];
  turnIndex: number;
  gate: number;
  gates: number;
  attempts: FamiliePartyFinaleAttempt[];
  retryPending: boolean;
  retryUsed: string[];
  turnStartedAt: number;
  turnEndsAt: number;
  /** Nur der Server und das TV kennen das Timing-Fenster. */
  windowStart: number;
  windowEnd: number;
  result: {
    rows: FamiliePartyFinaleResultRow[];
    winnerIds: string[];
    winnerNames: string[];
    solution: string;
  } | null;
}

export interface FamiliePartyMinigame {
  id: string;
  gameId: FamilyMinigameId;
  title: string;
  fieldId: string;
  /** Jeder gegen jeden, Team oder Duell. */
  mode: import("../familieparty/minigames/types").FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: import("../familieparty/minigames/types").FamilyMinigameTeam[];
  /** Angebot -> Übung -> Wetten -> Lauf (Countdown + Aufgabe) -> Ergebnis. */
  status: "auswahl" | "angebot" | "uebung" | "wetten" | "lauf" | "ergebnis";
  /** 1-aus-3-Wahl vor dem Übungsangebot. */
  choiceEndsAt: number | null;
  chooserId: string | null;
  choices: import("../familieparty/minigames/types").FamilyMinigameChoice[];
  chosenIndex: number | null;
  /** Ob nach der Wahl das Übungsangebot folgt. */
  practiceOffer: boolean;
  /** Ende des 6-Sekunden-Angebots; null, wenn kein Angebot läuft. */
  offerEndsAt: number | null;
  knownIds: string[];
  practiceRun: FamilyMinigameRun | null;
  practiceResult: FamilyMinigameEvaluation | null;
  practiceGoal: string;
  startsAt: number;
  bettingEndsAt: number;
  countdownEndsAt: number;
  endsAt: number;
  /** Nur der Server kennt Zustand, Lösung und Rohpunkte bis zur Auflösung. */
  run: FamilyMinigameRun;
  scores: Record<string, number>;
  ranking: string[];
  awards: Record<string, number>;
  bets: FamiliePartyMinigameBet[];
  consolationIds: string[];
  /** Nur echte Spiele: Beleg für den Taler-Ausgleich bei Rückstand. */
  gummibandAudit?: import("../familieparty/minigames/types").FamilyMinigameGummibandAudit[];
  resultAt: number | null;
  resume: "wurf" | "feld" | "finale";
  evaluation: FamilyMinigameEvaluation | null;
  tv: FamilyMinigameTvView | null;
  phone: FamilyMinigamePhoneTask | null;
  /** Nur echte Partien; nie aus einer Übung. */
  recordLine: string | null;
  newRecordIds: string[];
}

export interface FamiliePartyEncounter {
  playerId: string;
  fieldId: string;
  amount: number;
}

export interface FamiliePartyRoll {
  playerId: string;
  die: number;
  /** Würfel plus Aufwind, ohne Sprung durch eine Abkürzung. */
  steps: number;
  tailwind: boolean;
  free: boolean;
}

export interface FamiliePartyJunctionOption {
  to: string;
  label: string;
  shortcut: boolean;
  cost: number;
}

export interface FamiliePartyJunction {
  playerId: string;
  nodeId: string;
  /** Schritte nach der Wahl; 0 = exakt auf der Gabelung gelandet. */
  remainingSteps: number;
  options: FamiliePartyJunctionOption[];
}

export interface FamiliePartyMove {
  playerId: string;
  from: number;
  to: number;
  steps: number;
  /** Alle betretenen Felder in Reihenfolge, inklusive Abkürzungsziel. */
  path: number[];
  shortcut: string | null;
}

export interface FamiliePartyGummiband {
  /** true = die Person lag vor dem Feld mindestens vier Taler zurück. */
  behind: boolean;
  deficit: number;
  rank: number;
  /** Zusätzlicher Taler aus dem Aufholen; 0 bei Führung. */
  bonus: number;
}

export interface FamiliePartyFieldResult {
  fieldId: string;
  name: string;
  kind: "normal" | "event" | "key" | "encounter" | "shop" | "sluice" | "night" | "zoll";
  quarter: string;
  text: string;
  key: FamiliePartyKey | null;
  reward: string | null;
  doubled: boolean;
  shortcut: string | null;
  /** Tatsächliche Änderung dieses Feldes; Grundlage für das Zählwerk am TV. */
  coinDelta: number;
  keyDelta: number;
  /** Nur auf Talerfeldern: Werte für den Gummiband-Beleg. */
  gummiband: FamiliePartyGummiband | null;
  /** Gezogene Ereigniskarte, nur auf einem Ereignisfeld. */
  card: EreignisKarte | null;
}

export interface FamiliePartyEndBonus {
  id: "minigame-siege" | "strecke" | "letzte-runde";
  title: string;
  subtitle: string;
  winnerIds: string[];
  winnerNames: string[];
  value: number;
  unit: string;
  stars: number;
}

/** Der Wendepunkt: eine Person entscheidet über den Zoll am Neckarsteg. */
export interface FamiliePartyZoll {
  playerId: string;
  name: string;
  /** null = offen; true = Brücke offen; false = geschlossen. */
  offen: boolean | null;
  at: number;
  /** Ergebnis für alle, sobald entschieden. */
  text: string | null;
}

/** Ein ausgesetzter Zug: wer, warum, und wie viele Züge noch offen sind. */
export interface FamiliePartySkip {
  playerId: string;
  name: string;
  /** Grund für TV und Handy, z. B. der Kartentitel. */
  reason: string;
  /** Züge, die nach diesem Aussetzen noch offen sind (0 = erledigt). */
  rest: number;
  at: number;
}

export type FamiliePartyTempo = "normal" | "flott";

export interface FamiliePartyRoom extends BaseRoom {
  game: "familieparty";
  mode: FamiliePartyMode;
  /** Ein Tempo für die ganze Partie, nicht je Zug. */
  tempo: FamiliePartyTempo;
  durationMin: number;
  maxPlayers: number;
  lastRoundDouble: boolean;
  drinks: boolean;
  /** Knoten-ID je Person; alte Spielstände dürfen noch Zahlen enthalten. */
  positions: Record<string, string | number>;
  keys: Record<string, FamiliePartyKeys>;
  coins: Record<string, number>;
  /** Sterne: kosten 20 Taler, zählen am Ende doppelt. */
  sterne: Record<string, number>;
  /** Runde, in der zuletzt ein Stern gekauft wurde. */
  lastStarRound: Record<string, number>;
  /** Runde, in der zuletzt ein Schlüssel gekauft wurde. */
  lastKeyRound: Record<string, number>;
  /** Auszahlung am letzten Rundenende, für das TV. */
  lastPayout: {
    round: number;
    rows: { playerId: string; name: string; place: number; coins: number }[];
  } | null;
  turnIndex: number;
  lastRoll: FamiliePartyRoll | null;
  lastMove: FamiliePartyMove | null;
  lastField: FamiliePartyFieldResult | null;
  /** Zuletzt gezogene Ereigniskarte; bleibt bis zur nächsten Landung stehen. */
  lastCard: EreignisKarte | null;
  /** Nächste Position im Kartenstapel der Ereignisfelder. */
  eventDeckIndex: number;
  /** Personen, die den Schleusenbonus schon bekommen haben. */
  sluicePaid: string[];
  /** Züge, die eine Person aussetzt (Karte). Schlüssel = Personen-ID. */
  skipTurns: Record<string, number>;
  /** Letzter ausgesetzter Zug; der Regelkern setzt und räumt ihn. */
  lastSkip: FamiliePartySkip | null;
  /** Offener oder entschiedener Zoll am Neckarsteg; gilt für alle. */
  zoll: FamiliePartyZoll | null;
  lastEvent: string;
  /** Alle Führenden – bei Gleichstand mehrere. */
  leaderIds: string[];
  freeRollUsed: string[];
  winnerIds: string[];
  inventory: Record<string, FamiliePartyItemId[]>;
  lastShopRound: Record<string, number>;
  lastShop: FamiliePartyShopPurchase | null;
  lastItemUse: FamiliePartyItemUse | null;
  extraRolls: Record<string, number>;
  /** Geheime Aktionskarten je Person; nur der Server und das eigene Handy sehen die IDs. */
  hand: Record<string, string[]>;
  /** Restlicher Aktionskartenstapel, gemischt aus `handkartenDeck()` plus Ablage. */
  handDeck: string[];
  /** Ausgespielte Karten; füllt den Stapel wieder auf. */
  handAbgelegt: string[];
  /** Letzte ausgespielte Karte für TV und Handys, erst nach dem Ausspielen sichtbar. */
  handReveal: FamiliePartyHandReveal | null;
  /** Schutzschilde gegen Diebstahl und Maut; wird beim Treffer verbraucht. */
  handSchutz: Record<string, number>;
  /** Offene Zollfreiheit; die nächste Zollzahlung entfällt. */
  handZollfrei: Record<string, boolean>;
  /** Zusatzfelder für den nächsten eigenen Wurf. */
  handSchritte: Record<string, number>;
  /** Ausgespielte Handkarten je Person; zählt für die Auszeichnung. */
  handCardCount: Record<string, number>;
  /** Zurückgelegte Felder je Person; zählt für die Auszeichnung. */
  distance: Record<string, number>;
  /** Größter Taler-Rückstand zum Führenden; Grundlage für den Comeback-Preis. */
  comebackMax: Record<string, number>;
  /** Legacy-Stadtplan ("main"/"shortcut") oder eine konkrete Knoten-ID. */
  routeChoices: Record<string, string | null>;
  /** Offene Wegwahl an einer Gabelung; blockiert Würfeln und Feldabschluss. */
  junction: FamiliePartyJunction | null;
  encounter: FamiliePartyEncounter | null;
  messages: FamiliePartyMessage[];
  duel: FamiliePartyDuel | null;
  lastDuel: FamiliePartyDuel | null;
  minigame: FamiliePartyMinigame | null;
  /** Ohne Wiederholung, bis alle aktiven Spiele einmal dran waren. */
  minigameHistory: FamilyMinigameId[];
  /** Eine Runde startet höchstens ein Minispiel (Feld oder Rundenende). */
  minigameRound: number | null;
  /** Ergebnis jeder gespielten Glücksrunde für das Album. */
  minigameAlbum: FamiliePartyAlbumEntry[];
  /** Serverzustand: pro Person und Gerät gesehene Übungen. Gast-IDs enden mit der Session. */
  practiceSeen: Record<string, AnyGameId[]>;
  /** Siege, Niederlagen und Remis aus Duellen. */
  duelRecord: Record<string, FamiliePartyDuelRecord>;
  /** Kurzcode und Personen, die nur zuschauen und wetten. */
  spectatorCode: string;
  spectators: FamiliePartySpectator[];
  spectatorCoins: Record<string, number>;
  /** Das Abschlussspiel an der Schleuse Horkheim. */
  finale: FamiliePartyFinale | null;
  /** Auszeichnungen der Siegerehrung; der Server setzt sie einmal. */
  awards: FamiliePartyAuszeichnung[];
  /** Drei Sterne-Boni vor dem Podium; der Server setzt sie einmal. */
  endBonuses: FamiliePartyEndBonus[];
  /** Serverzeit, ab der die Bonus-Overlays laufen. */
  endBonusesAt: number | null;
  /** Optional: diese Person bedient das Rennen am TV mit Pfeiltasten/Leertaste. */
  tvPlayerId?: string | null;
  /** Beginn der laufenden Zugphase; der Server setzt sie. */
  turnStartedAt: number;
  /** Ende der sichtbaren Zugphase; vorher gibt der Server keine Aktion frei. */
  turnEndsAt: number;
  /** Ende der offenen Gabelungswahl; danach nimmt der Server den Hauptweg. */
  junctionEndsAt: number;
  /** Ende der Wartezeit ohne Wurf; danach würfelt der Server selbst. */
  turnIdleEndsAt: number;
}

export interface FamiliePartyHandReveal {
  playerId: string;
  name: string;
  cardId: string;
  cardName: string;
  text: string;
  at: number;
}

export interface WoLiegtWasRoom extends BaseRoom {
  game: "woliegtwas";
  places: import("../welt/wo-liegt-was/logic").Place[];
  index: number;
  endsAt: number;
  revealEndsAt: number | null;
  pins: Record<string, import("../welt/wo-liegt-was/logic").LatLon>;
  submitted: Record<string, boolean>;
  scores: Record<string, number>;
  roundPoints: Record<string, number>;
  coins: Record<string, number>;
  goldPaid: Record<string, boolean>;
  lastResult: import("../welt/wo-liegt-was/room").PinRoundResult | null;
}

export type Room =
  | QuizRoom
  | ReactionRoom
  | WerRoom
  | FamiliePartyRoom
  | WoLiegtWasRoom;

export type Audience = "tv" | "play";
