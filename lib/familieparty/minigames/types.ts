/**
 * Gemeinsame Typen für FamilieParty-Minispiele.
 *
 * Ein Modul bekommt nur den Serverzustand und liefert getrennte Sichten für
 * TV und Handy. Die Handy-Sicht enthält nie die Lösung oder fremde Eingaben.
 */

export type FamilyMinigameId =
  // Runde BD: die fünf Spiele der Bibliothek.
  | "spurfolge"
  | "gleichklang"
  | "halteband"
  | "signalwechsel"
  | "saatkorb"
  | "blitzreaktion"
  | "zahlenjagd"
  | "merkfolge"
  | "schieber"
  | "schaetzen"
  | "sortieren"
  | "duelltipp"
  | "gedaechtniswette"
  | "schleusenwaerter"
  | "glockentakt"
  | "basstakt"
  | "blitzduell"
  | "blindstopp"
  | "hafenlauf"
  | "hafenlauf-nord"
  | "hafenlauf-sued"
  | "hafenlauf-west"
  | "hafenlauf-ost"
  | "hafenlauf-nacht"
  | "hafenlauf-regen"
  | "hafenlauf-binnen"
  | "blitzreaktion-hoch"
  | "blitzreaktion-tief"
  | "blitzreaktion-nacht"
  | "blitzreaktion-regen"
  | "blitzreaktion-wind"
  | "blitzreaktion-eng"
  | "blindstopp-fein"
  | "blindstopp-grob"
  | "schaetzen-nah"
  | "gedaechtniswette-kurz"
  // Etappe 1: die ersten sechs Katalogkarten.
  | "karte-01-hafen-blitz"
  | "karte-02-zahlenjagd-campus"
  | "karte-03-merkfolge-kilianskirche"
  | "karte-04-neckarturm-wie-weit"
  | "karte-05-altstadt-wo-war-das"
  | "karte-06-rathaus-sortieren"
  // Etappe 2: Karten 07 bis 12.
  | "karte-07-stadtgalerie-farbcode"
  | "karte-08-neckarsteg-pegel"
  | "karte-09-deutschhof-was-passt-nicht"
  | "karte-10-wartberg-hoehenblick"
  | "karte-11-theresienwiese-lueckenlauf"
  | "karte-12-schleuse-torpuzzle"
  // Etappe 3: die Teamspiele 13 bis 17.
  | "karte-13-neckarsteg-doppelpass"
  | "karte-14-nsu-museum-zwillingsblick"
  | "karte-15-stadtgalerie-team-tresor"
  | "karte-16-hafen-lotsen"
  | "karte-17-marktplatz-marktstand"
  // Etappe 4: Team II, Karten 18 bis 22.
  | "karte-18-kilianskirche-glockenfolge"
  | "karte-19-audi-forum-taktstrasse"
  | "karte-20-experimenta-forschungsteam"
  | "karte-21-deutschhof-bildergeschichte"
  | "karte-22-boeckingen-kurierfahrt"
  // Etappe 5: die Duelle 23 bis 27.
  | "karte-23-marktplatz-duell-tipp"
  | "karte-24-schleuse-zweikampf"
  | "karte-25-deutschhof-reizbild"
  | "karte-26-neckarturm-turmduell"
  | "karte-27-altstadt-brezelduell"
  // Etappe 6: Duell II, Karten 28 bis 30.
  | "karte-28-bukowski-nachtduell"
  | "karte-29-neckarsteg-pegelduell"
  | "karte-30-wartberg-gipfelduell"
  // Eigenes Flaggschiff: die Schleuse Horkheim mit vier Kammern.
  | "schleuse-horkheim"
  // Sechs Heilbronn-Spiele: TV-Bühne und Handy-Steuerung.
  | "zweirad-gang"
  | "schleuse-waerter"
  | "glocken-takt"
  | "boot-parcours"
  | "turm-blick"
  | "labor-mix";

export type FamilyMinigameMode = "ffa" | "team" | "duel";

/** Genau eine Spielform und genau ein Kernwert pro Karte. */
export type FamilyMinigameForm = "time" | "race" | "survival" | "estimate";
export type FamilyMinigameChoiceReward = "punkte" | "duell";

export interface FamilyMinigameChoice {
  id: string;
  gameId: FamilyMinigameId;
  form: FamilyMinigameForm;
  durationMs: number;
  reward: FamilyMinigameChoiceReward;
}


export interface FamilyMinigameMetric {
  key: string;
  name: string;
  unit: string;
  better: "lower" | "higher";
  /** Schätzspiele haben keinen Rekord, sondern eine Trefferquote. */
  record: boolean;
}

export interface FamilyMinigameCoreValue {
  value: number;
  display: string;
  unit: string;
  better: "lower" | "higher";
  /** Nur ein echtes Ziel schreibt einen Rekord; unfertige Rennen bleiben draußen. */
  recordEligible?: boolean;
}

export type FamilyMinigameRacePattern = "alternate" | "hold" | "rhythm" | "direction";

export interface FamilyMinigameRaceLane {
  playerId: string;
  name: string;
  color: number;
  progress: number;
  step: number;
  checkpoint: number;
  finished: boolean;
  place: number;
  next: "left" | "right" | "hold" | "release" | "tap";
  last: string | null;
  remaining: string;
}

export interface FamilyMinigameRaceTv {
  cardNumber: number;
  cardName: string;
  theme: string;
  pattern: FamilyMinigameRacePattern;
  length: number;
  checkpoints: number;
  checkpointsAt: number[];
  lanes: FamilyMinigameRaceLane[];
  instruction: string;
  announcement: string | null;
  finishAt: number | null;
}

export interface FamilyMinigameRacePhone {
  cardNumber: number;
  cardName: string;
  pattern: FamilyMinigameRacePattern;
  progress: number;
  step: number;
  length: number;
  checkpoint: number;
  checkpoints: number;
  next: "left" | "right" | "hold" | "release" | "tap";
  last: string | null;
  remaining: string;
}

export interface FamilyMinigameTeam {
  id: string;
  name: string;
  playerIds: string[];
}

export type FamilyMinigamePhase = "countdown" | "task" | "result";

export interface FamilyMinigamePlayer {
  id: string;
  name: string;
}

export interface FamilyMinigameInput {
  kind:
    | "tap"
    | "hold"
    | "release"
    | "open"
    | "number"
    | "cell"
    | "slider"
    | "estimate"
    | "move"
    | "submit"
    | "choice"
    | "bet"
    | "pick"
    | "left"
    | "right"
    | "mix";
  value?: number | string;
  index?: number;
  direction?: "up" | "down";
}

export interface FamilyMinigameRow {
  playerId: string;
  name: string;
  score: number;
  label: string;
  valid: boolean;
}

export interface FamilyMinigameEvaluation {
  rows: FamilyMinigameRow[];
  ranking: string[];
  awards: Record<string, number>;
  winnerIds: string[];
  tiedTop: boolean;
  solution: string;
  /** Ein Kernwert pro Person; wird für Übung und Rekordbuch gelesen. */
  coreValues?: Record<string, FamilyMinigameCoreValue>;
  /** Nur für Schätzspiele: „3 von 3 nah dran“. */
  hitRate?: string;
}

export interface FamilyMinigameZoom {
  /** Vergrößerung nach der Auflösung, z. B. 2,4. */
  scale: number;
  /** Fokuspunkt in Prozent der Bildfläche. */
  x: number;
  y: number;
}

export interface FamilyMinigameMarker {
  /** Treffer-Marke in Prozent der Bildfläche. */
  x: number;
  y: number;
  label: string;
}

export interface FamilyMinigameImage {
  src: string;
  alt: string;
  /** Nur nach der Auflösung: Zoom auf die Trefferstelle. */
  zoom?: FamilyMinigameZoom;
  /** Nur nach der Auflösung: sichtbare Treffer-Marke. */
  marker?: FamilyMinigameMarker;
}

export interface FamilyMinigameTvCell {
  label: string;
  /** „mark“ ist eine beschriftete Marke am Rand, etwa außerhalb der Skala. */
  tone?: "idle" | "active" | "good" | "bad" | "hidden" | "mark";
  /** Bildkarten zeigen je Feld ein lizenziertes Bild. */
  image?: FamilyMinigameImage;
}

export interface FamilyMinigameTvPlayer {
  playerId: string;
  name: string;
  status: string;
  value?: string;
  tone?: "idle" | "good" | "bad" | "done" | "waiting";
}

export type FamilyMinigameSceneKind =
  | "zweirad"
  | "schleuse"
  | "glocken"
  | "boot"
  | "turm"
  | "labor";

export interface FamilyMinigameSceneRow {
  playerId: string;
  name: string;
  /** Anzeigewert, z. B. „Gang 2“ oder „18 Treffer“. */
  value: string;
  status: string;
  tone: "idle" | "good" | "bad" | "done" | "waiting";
  /** Füllstand, Trefferquote oder Strecke in Prozent (0–100). */
  percent: number;
  /** Bahn bei Boot-Parcours (0–2). */
  lane?: number;
  /** Mischfarbe bei Labor-Mix. */
  color?: string;
}

export interface FamilyMinigameScene {
  kind: FamilyMinigameSceneKind;
  headline: string;
  caption: string;
  /** Gesamtfortschritt der Aufgabe in Prozent (0–100). */
  progress: number;
  /** Marke oder grünes Band in Prozent (0–100). */
  markPercent?: number;
  /** Rundenanzeige, z. B. „Runde 2 von 5“. */
  roundLabel?: string | null;
  /** Nur Turm-Blick: das große Motiv am TV. */
  image?: FamilyMinigameImage | null;
  /** Nur Labor-Mix: die gesuchte Mischfarbe. */
  targetColor?: string | null;
  /** Nur Boot-Parcours: Treibgut auf dem Fluss, 0 = links, 100 = rechts. */
  hazards?: { id: string; lane: number; percent: number }[];
  rows: FamilyMinigameSceneRow[];
}

export interface FamilyMinigameTvView {
  gameId: FamilyMinigameId;
  phase: FamilyMinigamePhase;
  kicker: string;
  headline: string;
  instruction: string;
  detail: string | null;
  cells: FamilyMinigameTvCell[];
  columns: number;
  players: FamilyMinigameTvPlayer[];
  footer: string | null;
  solution: string | null;
  /** Nur bei Rennen: Strecke, Läufer und Checkpoint-Marken am TV. */
  race?: FamilyMinigameRaceTv | null;
  /** Nur bei Bildkarten: lizenziertes Ortsfoto samt Nachweis. */
  image?: FamilyMinigameTvImage | null;
  /** Nur die Schleuse: vier Kammern mit eigener Marke und eigenem Pegel. */
  sluice?: FamilyMinigameSluiceView | null;
  /** Die Heilbronn-Bühne für die sechs neuen Spiele. */
  scene?: FamilyMinigameScene | null;
}

/** Eine Kammer am TV: eigener Pegel, Marke, Status, Ergebnis. */
export interface FamilyMinigameSluiceChamber {
  playerId: string;
  name: string;
  fill: number;
  fillPercent: number;
  markPercent: number;
  holding: boolean;
  rate: number;
  at: number;
  deviation: number;
  spilled: boolean;
  status: string;
  tone: "idle" | "flowing" | "close" | "spilled" | "win" | "calm";
  rank: number | null;
  award: number | null;
  winner: boolean;
}

/** Die ganze Bühne der Schleuse. Nur am TV; fremde Eingaben bleiben hier. */
export interface FamilyMinigameSluiceView {
  mark: number;
  scale: number;
  secondsLeftMs: number;
  phase: FamilyMinigamePhase;
  at: number;
  endsAt: number;
  chambers: FamilyMinigameSluiceChamber[];
  leaderId: string | null;
  solution: string | null;
}

/** Nur die eigene Kammer; das Handy sieht keine fremden Pegel. */
export interface FamilyMinigameSluicePhone {
  fill: number;
  fillPercent: number;
  mark: number;
  markPercent: number;
  scale: number;
  rate: number;
  holding: boolean;
  at: number;
  endsAt: number;
  deviation: number;
  near: boolean;
  spilled: boolean;
}

export interface FamilyMinigameTvImage {
  src: string;
  alt: string;
  /** Ein Satz Bildnachweis, z. B. „Foto: Name · CC BY-SA 4.0“. */
  credit: string;
  /** Nur nach der Auflösung: Zoom auf die Trefferstelle. */
  zoom?: FamilyMinigameZoom;
  /** Nur nach der Auflösung: sichtbare Treffer-Marke. */
  marker?: FamilyMinigameMarker;
  /** Eigenes Vektormotiv statt Foto: bleibt klein und unverzerrt. */
  motif?: boolean;
}

export interface FamilyMinigameOption {
  id: string;
  label: string;
  /** Nur Turm-Blick: ein eigenes Motiv am Handy. */
  image?: FamilyMinigameImage;
}

export interface FamilyMinigamePhoneTask {
  gameId: FamilyMinigameId;
  phase: FamilyMinigamePhase;
  title: string;
  instruction: string;
  detail: string | null;
  mode:
    | "tap"
    | "number"
    | "sequence"
    | "slider"
    | "range"
    | "estimate"
    | "sort"
    | "choice"
    | "grid"
    | "memory"
    | "race"
    | "steer"
    | "mix";
  /** Spalten der Trefferflächen; bei 320 px bricht das Raster auf vier um. */
  columns?: number;
  /** „zones“ macht aus den Optionen große Flächen, „keys“ ein schmales Tastenfeld. */
  layout?: "zones" | "keys";
  /** Eigene Beschriftung des Bestätigen-Knopfs (Range-Spiele). */
  confirmLabel?: string;
  /** Einheit der Regler-Anzeige; ohne Angabe Meter. */
  unit?: string;
  /** Optionale Zweitsteuerung; bleibt am Handy, nie am TV. */
  controls?: ("hold" | "release" | "open")[];
  /** Beschriftete Hand für die Übung, z. B. „Daumen halten“. */
  hand?: string;
  /** Eigene Beschriftung des großen Tippknopfs, z. B. „SCHALTEN“. */
  tapLabel?: string;
  options?: FamilyMinigameOption[];
  cards?: FamilyMinigameOption[];
  min?: number;
  max?: number;
  step?: number;
  sequenceLength?: number;
  progress?: number;
  bet?: number | null;
  memoryStep?: "bet" | "pick";
  /** Nur bei Rennen: eigener Fortschritt, eigene Checkpoints, keine Fremddaten. */
  race?: FamilyMinigameRacePhone;
  /** Ab wann die Handy-Eingabe geöffnet ist (Countdown oder Merkfenster). */
  availableAt?: number;
  /** Nur bei Bildkarten: das eigene Bild, nie das der anderen Person. */
  image?: FamilyMinigameImage;
  /** Nur die Schleuse: eigener Pegel, eigene Strömung, keine Fremddaten. */
  sluice?: FamilyMinigameSluicePhone | null;
  /** Nur Labor-Mix: Zielwerte und Zielfarbe, nie die Lösung der anderen. */
  mixTarget?: { a: number; b: number; color: string } | null;
  disabled: boolean;
  submitted: boolean;
  status: string;
}

export interface FamilyMinigameContext {
  players: FamilyMinigamePlayer[];
  /** Beginn der sichtbaren Aufgabe nach dem Countdown. */
  playAt: number;
  endsAt: number;
  random: () => number;
  round: number;
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
}

export interface FamilyMinigameModule<S> {
  id: FamilyMinigameId;
  title: string;
  description: string;
  durationMs: number;
  start(context: FamilyMinigameContext): S;
  input(state: S, playerId: string, input: FamilyMinigameInput, at: number): S;
  evaluate(state: S, players: FamilyMinigamePlayer[], now: number): FamilyMinigameEvaluation;
  tv(
    state: S,
    players: FamilyMinigamePlayer[],
    now: number,
    phase: FamilyMinigamePhase,
    evaluation: FamilyMinigameEvaluation | null,
  ): FamilyMinigameTvView;
  phone(
    state: S,
    playerId: string,
    players: FamilyMinigamePlayer[],
    now: number,
    phase: FamilyMinigamePhase,
    evaluation: FamilyMinigameEvaluation | null,
  ): FamilyMinigamePhoneTask;
  /** Rennen enden, sobald die erste Person im Ziel ist. */
  endsAt?(state: S, now: number): number | null;
}

export interface FamilyMinigameRun {
  gameId: FamilyMinigameId;
  title: string;
  players: FamilyMinigamePlayer[];
  startedAt: number;
  countdownEndsAt: number;
  endsAt: number;
  state: unknown;
  accepted: number;
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
  form: FamilyMinigameForm;
  metric: FamilyMinigameMetric;
  practice: boolean;
}

export interface FamilyMinigameGummibandAudit {
  playerId: string;
  behind: boolean;
  deficit: number;
  rank: number;
  bonus: number;
  coinsBefore: number;
  coinsAfter: number;
}
