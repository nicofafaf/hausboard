/**
 * Activity-Räume im Speicher – wie die bestehenden Spielräume: kein
 * Datenbankzugriff, zwei Stunden Leben, ein Ereignisbus für SSE und ein
 * Server-Timer für Zuguhr und Pausenwechsel.
 */
import {
  ACTIVITY_SALON,
  activityDueAt,
  addActivityGuest,
  addActivityTeam,
  advanceActivity,
  answerActivity,
  buzzActivity,
  claimActivityPresenter,
  createActivityRoom,
  jokerActivity,
  deleteActivityTeam,
  endActivityGame,
  endTestRound,
  errateActivity,
  finishBoardCard,
  isActivityExpired,
  setActivityReduziert,
  ueberschreibeJuryActivity,
  joinActivity,
  nextActivityTurn,
  publicActivity,
  removeActivityPlayer,
  renameActivityPlayer,
  assignActivityTeam,
  renameActivityTeam,
  resetActivity,
  activityBeginneZug,
  buzzerWertungActivity,
  restartBoardActivity,
  returnBoardToLobby,
  rollBoardActivity,
  restartPartyActivity,
  setActivityFigur,
  setActivityModus,
  setActivityOffeneRunden,
  setActivityPauseAufloesung,
  setActivitySpielzeit,
  setActivityTeam,
  setActivityTeamCount,
  setActivityTurnMs,
  setActivityZaehlung,
  spinActivityTeams,
  startActivity,
  startBoardActivity,
  startTestRound,
  testActivityAction,
  touchActivity,
  verstossActivity,
  voteActivityJury,
  waehleRisiko,
} from "./engine";
import { ACTIVITY_TERMS, type ActivityTerm } from "./pool";

/**
 * W5 P2: Eigene Begriffe der Familie, die die nächste Partie mitbekommt.
 * Die API-Routen laden sie aus der Datenbank und legen sie hier ab, bevor
 * eine Runde gestartet oder neu begonnen wird (die Raumlogik bleibt synchron).
 */
let eigeneActivityTerms: readonly ActivityTerm[] = [];

export function setEigeneActivityTerms(terms: readonly ActivityTerm[]): void {
  eigeneActivityTerms = terms;
}

function aktiveTerms(terms?: readonly ActivityTerm[]): readonly ActivityTerm[] | undefined {
  if (terms && terms.length > 0) return [...ACTIVITY_TERMS, ...terms];
  if (eigeneActivityTerms.length > 0) return [...ACTIVITY_TERMS, ...eigeneActivityTerms];
  return undefined;
}
import {
  ACTIVITY_PARTY_ZIEL,
  ACTIVITY_TEAM_COLOR_KEYS,
  type ActivityJuryVote,
  type ActivityModus,
  type ActivityRisiko,
  type ActivityRoom,
  type ActivityZaehlung,
  type NewActivityPlayer,
  type PublicActivityState,
} from "./engine";
import {
  activityFarbeForIndex,
  activityFigurForIndex,
  isActivityFarbe,
  isActivityFigur,
} from "./figuren";
import {
  ACTIVITY_DEFAULT_SPIELZEIT,
  activityLaengeForSpielzeit,
} from "./brett";
import { loadJson, saveJson, scheduleJson } from "@/lib/runtime/persist";

const globalForActivity = globalThis as unknown as {
  hbActivityRooms?: Map<string, ActivityRoom>;
  hbActivityListeners?: Map<string, Set<() => void>>;
  hbActivityTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const rooms = (globalForActivity.hbActivityRooms ??= new Map<string, ActivityRoom>());
const listeners = (globalForActivity.hbActivityListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForActivity.hbActivityTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

const STATE_FILE = "activity";
let hydrated = false;

function snapshot(now: number = Date.now()): ActivityRoom[] {
  // Beendete/geschlossene Räume nur kurz behalten; die Datei bleibt klein.
  return [...rooms.values()].filter(
    (room) => !room.closed || now - room.updatedAt < 30 * 60_000,
  );
}

function persist(immediate = false): void {
  const roomsNow = snapshot();
  if (immediate) saveJson(STATE_FILE, roomsNow);
  else scheduleJson(STATE_FILE, roomsNow);
}

function ensureHydrated(): void {
  if (hydrated) return;
  hydrated = true;
  const saved = loadJson<ActivityRoom[]>(STATE_FILE);
  if (!Array.isArray(saved)) return;
  const now = Date.now();
  for (const room of saved) {
    if (!room || typeof room.code !== "string" || !Array.isArray(room.players)) continue;
    if (isActivityExpired(room, now)) continue;
    // Ältere Stände kennen neue Felder noch nicht: ruhig ergänzen.
    const spielzeitMin =
      room.spielzeitMin === 20 || room.spielzeitMin === 40 || room.spielzeitMin === 60
        ? room.spielzeitMin
        : ACTIVITY_DEFAULT_SPIELZEIT;
    const brettLaenge =
      room.brettLaenge === 18 || room.brettLaenge === 32 || room.brettLaenge === 48
        ? room.brettLaenge
        : activityLaengeForSpielzeit(spielzeitMin);
    const teams = room.teams.map((team, index) => ({
      ...team,
      color: team.color ?? ACTIVITY_TEAM_COLOR_KEYS[index % ACTIVITY_TEAM_COLOR_KEYS.length]!,
      figur: team.figur ?? ACTIVITY_SALON[index]?.figur ?? null,
      feld:
        typeof team.feld === "number" && Number.isInteger(team.feld)
          ? Math.max(0, Math.min(brettLaenge - 1, team.feld))
          : room.party === true
            ? 0
            : Math.max(
                0,
                Math.min(
                  brettLaenge - 1,
                  Math.max(
                    0,
                    ...room.players
                      .filter((player) => player.teamId === team.id)
                      .map((player) => (typeof player.feld === "number" ? player.feld : 0)),
                  ),
                ),
              ),
    }));
    const players = room.players.map((player, index) => ({
      ...player,
      figur: isActivityFigur(player.figur) ? player.figur : activityFigurForIndex(index),
      farbe: isActivityFarbe(player.farbe) ? player.farbe : activityFarbeForIndex(index),
      bereit: player.bereit === true,
      feld:
        typeof player.feld === "number" && Number.isInteger(player.feld)
          ? ((player.feld % 32) + 32) % 32
          : 0,
      punkte:
        typeof player.punkte === "number" && Number.isInteger(player.punkte) && player.punkte > 0
          ? player.punkte
          : 0,
    }));
    const restored: ActivityRoom = {
      ...room,
      players,
      teams,
      spielzeitMin,
      brettLaenge,
      closed: room.closed === true,
      hold: room.hold === true,
      party: room.party === true,
      zielPunkte:
        typeof room.zielPunkte === "number" && room.zielPunkte > 0
          ? room.zielPunkte
          : ACTIVITY_PARTY_ZIEL,
      teamDraw: room.teamDraw ?? null,
      turnMs: typeof room.turnMs === "number" && room.turnMs > 0 ? room.turnMs : 60_000,
      step: room.step ?? null,
      die: typeof room.die === "number" ? room.die : null,
      move: room.move ?? null,
      turnPlayerId: typeof room.turnPlayerId === "string" ? room.turnPlayerId : null,
      termPunkte:
        typeof room.termPunkte === "number" && Number.isInteger(room.termPunkte) && room.termPunkte > 0
          ? room.termPunkte
          : 0,
      event: room.event ?? null,
      modus: room.modus === "solo" || room.modus === "blitz" ? room.modus : "klassik",
      zaehlung: room.zaehlung === "punkte" ? "punkte" : "felder",
      offeneRunden: room.offeneRunden !== false,
      pauseAufloesung: room.pauseAufloesung !== false,
      pauseTerm: room.pauseTerm ?? null,
      pausePresenterId: typeof room.pausePresenterId === "string" ? room.pausePresenterId : null,
      jury: room.jury ?? null,
      testmodus: room.testmodus === true,
      testBotId: typeof room.testBotId === "string" ? room.testBotId : null,
      risiko: room.risiko === 3 || room.risiko === 4 || room.risiko === 5 ? room.risiko : null,
      offeneRunde: room.offeneRunde === true,
      buzzer: room.buzzer ?? null,
      buzzerSperreBis: typeof room.buzzerSperreBis === "number" ? room.buzzerSperreBis : null,
      buzzerGesperrt: Array.isArray(room.buzzerGesperrt)
        ? room.buzzerGesperrt.filter((entry): entry is string => typeof entry === "string")
        : [],
      buzzerRestMs:
        typeof room.buzzerRestMs === "number" && room.buzzerRestMs >= 0 ? room.buzzerRestMs : null,
      verstoesse: Array.isArray(room.verstoesse) ? room.verstoesse : [],
      jokerUsedBy: Array.isArray(room.jokerUsedBy) ? room.jokerUsedBy : [],
      usedIds: Array.isArray(room.usedIds) ? room.usedIds : [],
      stats: room.stats ?? {
        correctByPlayer: {},
        fastestTurnMs: null,
        fastestPlayerId: null,
        highestRisk: 0,
        highestRiskPlayerId: null,
      },
      winnerPlayerId:
        typeof room.winnerPlayerId === "string" && players.some((player) => player.id === room.winnerPlayerId)
          ? room.winnerPlayerId
          : null,
    };
    rooms.set(restored.code, restored);
    if (!restored.closed) schedule(restored);
  }
}

function publish(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}

function clearTimer(code: string): void {
  const timer = timers.get(code);
  if (timer) clearTimeout(timer);
  timers.delete(code);
}

function schedule(room: ActivityRoom): void {
  clearTimer(room.code);
  const due = activityDueAt(room);
  if (due === null) return;
  const delay = Math.max(0, due - Date.now());
  const timer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const next = advanceActivity(current, Date.now());
    if (next !== current) {
      store(next);
    } else {
      // Uhr noch nicht fällig (Rundungsdifferenz): neu planen.
      schedule(current);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

function store(room: ActivityRoom, immediate = false): ActivityRoom {
  rooms.set(room.code, room);
  schedule(room);
  persist(immediate);
  publish(room.code);
  return room;
}

function advanceAndStore(room: ActivityRoom, now: number): ActivityRoom {
  const next = advanceActivity(room, now);
  if (next === room) return room;
  rooms.set(next.code, next);
  schedule(next);
  persist(true);
  publish(next.code);
  return next;
}

export function getActivityRoom(code: string): ActivityRoom | null {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return null;
  if (isActivityExpired(room, Date.now())) {
    rooms.delete(code);
    clearTimer(code);
    return null;
  }
  return advanceAndStore(room, Date.now());
}

export function viewActivity(
  code: string,
  audience: "tv" | "play",
  meId: string | null = null,
): PublicActivityState | null {
  const room = getActivityRoom(code);
  return room ? publicActivity(room, audience, Date.now(), meId) : null;
}

function newActivityCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < 4; index += 1) code += Math.floor(random() * 10);
  return code;
}

export function openActivityRoom(host: NewActivityPlayer): ActivityRoom {
  ensureHydrated();
  let code = newActivityCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = newActivityCode();
    guard += 1;
  }
  return store(createActivityRoom(host, code, Date.now()));
}

/**
 * Der Fernseher eröffnet die Runde selbst: leere Lobby ohne Handy, der Code
 * steht sofort am TV. Die ersten Handys füllen die Teams und starten die
 * Partie nach kurzem Countdown von selbst.
 */
export function openTvActivityRoom(tvId: string, forcedCode?: string): ActivityRoom {
  ensureHydrated();
  const now = Date.now();
  // Eine neue Lobby beendet die alte: deren Code verfällt, der neue gilt.
  for (const [key, previous] of [...rooms.entries()]) {
    if (previous.closed) continue;
    clearTimer(key);
    const ended: ActivityRoom = {
      ...previous,
      phase: "ergebnis",
      finished: true,
      closed: true,
      term: null,
      presenterId: null,
      currentTurn: null,
      nextAt: null,
      turnEndsAt: null,
      winnerPlayerId: null,
      updatedAt: now,
    };
    rooms.set(key, ended);
    publish(key);
  }
  persist();
  let code = forcedCode && /^\d{4}$/.test(forcedCode) && !rooms.has(forcedCode) ? forcedCode : newActivityCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = newActivityCode();
    guard += 1;
  }
  const room = createActivityRoom({ id: `tv:${tvId}`, name: "TV", guest: false }, code, now);
  // Der TV leitet die Lobby: erst sein Start (nach zwei fertigen Personen) beginnt die Partie.
  return store({ ...room, players: [], hostId: `tv:${tvId}`, hold: true, updatedAt: now }, true);
}

/** Der TV schließt die Lobby: kein Beitritt mehr, der Code verfällt. */
export function closeActivityRoom(code: string): ActivityRoom | null {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return null;
  clearTimer(code);
  const closed: ActivityRoom = {
    ...room,
    phase: "ergebnis",
    finished: true,
    closed: true,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    winnerPlayerId: null,
    term: null,
    presenterId: null,
    currentTurn: null,
    nextAt: null,
    turnEndsAt: null,
    updatedAt: Date.now(),
  };
  return store(closed, true);
}

/** So lange bleibt ein beendetes Ergebnis noch als Siegesbild am TV stehen. */
export const ACTIVITY_RESULT_VISIBLE_MS = 10 * 60_000;

/** Jüngster noch lebender Raum – der TV zeigt ihn, sobald das Handy ihn eröffnet hat. */
export function latestActivityRoom(): ActivityRoom | null {
  ensureHydrated();
  const now = Date.now();
  let best: ActivityRoom | null = null;
  for (const [code, room] of [...rooms.entries()]) {
    if (isActivityExpired(room, now)) {
      rooms.delete(code);
      clearTimer(code);
      continue;
    }
    const current = advanceAndStore(room, now);
    if (current.closed) continue;
    if (current.phase === "ergebnis" && now - current.updatedAt > ACTIVITY_RESULT_VISIBLE_MS) {
      continue;
    }
    if (!best || current.createdAt >= best.createdAt) best = current;
  }
  return best;
}

/** Alle laufenden Activity-Räume – für das Aufräumen offener Lobbys am TV. */
export function listActivityRooms(): ActivityRoom[] {
  ensureHydrated();
  return [...rooms.values()];
}

/** Jüngster lebender Raum, in dem diese Person schon mitspielt (für „Weiter zur Runde“). */
export function activityRoomForPlayer(playerId: string): ActivityRoom | null {
  ensureHydrated();
  const now = Date.now();
  let best: ActivityRoom | null = null;
  for (const [code, room] of [...rooms.entries()]) {
    if (isActivityExpired(room, now)) {
      rooms.delete(code);
      clearTimer(code);
      continue;
    }
    if (room.closed) continue;
    if (!room.players.some((player) => player.id === playerId)) continue;
    const current = advanceAndStore(room, now);
    if (!best || current.updatedAt >= best.updatedAt) best = current;
  }
  return best;
}

export function addActivityPlayer(
  code: string,
  player: NewActivityPlayer,
): { room: ActivityRoom | null; error: string | null } {
  const room = getActivityRoom(code);
  if (!room) return { room: null, error: "Den Raum gibt es nicht mehr." };
  try {
    return { room: store(joinActivity(room, player, Date.now()), true), error: null };
  } catch (error) {
    return { room, error: error instanceof Error ? error.message : "Beitritt nicht möglich." };
  }
}

export function renameActivityPlayerInRoom(
  code: string,
  playerId: string,
  name: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => renameActivityPlayer(room, playerId, name, now));
}

export function touchActivityPlayer(code: string, playerId: string): void {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return;
  const next = touchActivity(room, playerId, Date.now());
  if (next !== room) {
    rooms.set(code, next);
    persist();
  }
}

/** Führt eine Änderung aus und gibt den Fehlertext zurück, statt zu werfen. */
function apply(
  code: string,
  change: (room: ActivityRoom, now: number) => ActivityRoom,
): { room: ActivityRoom | null; error: string | null } {
  const room = getActivityRoom(code);
  if (!room) return { room: null, error: "Den Raum gibt es nicht mehr." };
  try {
    const now = Date.now();
    const next = change(room, now);
    if (next === room) return { room, error: null };
    return { room: store(next, true), error: null };
  } catch (error) {
    return { room, error: error instanceof Error ? error.message : "Das hat nicht geklappt." };
  }
}

export function setActivityFigurInRoom(
  code: string,
  playerId: string,
  figur: string,
  farbe: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) =>
    setActivityFigur(room, playerId, figur, farbe as never, now),
  );
}

export function setActivityTeamInRoom(
  code: string,
  playerId: string,
  teamId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityTeam(room, playerId, teamId, now));
}

export function assignActivityTeamInRoom(
  code: string,
  actorId: string,
  playerId: string,
  teamId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => assignActivityTeam(room, actorId, playerId, teamId, now));
}

/** Team-Anzahl (2, 3 oder 4 Salon-Teams) am TV oder Admin-Handy wählen. */
export function setActivityTeamCountInRoom(
  code: string,
  actorId: string,
  count: number,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityTeamCount(room, actorId, count, now));
}

/** Gast ohne Handy hinzufügen (TV oder Admin-Handy). */
export function addActivityGuestInRoom(
  code: string,
  actorId: string,
  name: string,
  teamId: string | null = null,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => addActivityGuest(room, actorId, name, teamId, now));
}

export function renameActivityTeamInRoom(
  code: string,
  actorId: string,
  teamId: string,
  name: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => renameActivityTeam(room, actorId, teamId, name, now));
}

export function addActivityTeamInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => addActivityTeam(room, actorId, now));
}

export function deleteActivityTeamInRoom(
  code: string,
  actorId: string,
  teamId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => deleteActivityTeam(room, actorId, teamId, now));
}

export function setActivitySpielzeitInRoom(
  code: string,
  actorId: string,
  minuten: number,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivitySpielzeit(room, actorId, minuten, now));
}

export function setActivityTurnMsInRoom(
  code: string,
  actorId: string,
  seconds: number,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityTurnMs(room, actorId, seconds, now));
}

export function setActivityModusInRoom(
  code: string,
  actorId: string,
  modus: ActivityModus,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityModus(room, actorId, modus, now));
}

export function setActivityZaehlungInRoom(
  code: string,
  actorId: string,
  zaehlung: ActivityZaehlung,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityZaehlung(room, actorId, zaehlung, now));
}

export function setActivityOffeneRundenInRoom(
  code: string,
  actorId: string,
  enabled: boolean,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityOffeneRunden(room, actorId, enabled, now));
}

export function setActivityPauseAufloesungInRoom(
  code: string,
  actorId: string,
  enabled: boolean,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityPauseAufloesung(room, actorId, enabled, now));
}

export function waehleRisikoInRoom(
  code: string,
  playerId: string,
  risiko: number,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => waehleRisiko(room, playerId, risiko, now));
}

export function buzzActivityRoom(
  code: string,
  playerId: string,
  fuerTeamId: string | null = null,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => buzzActivity(room, playerId, now, fuerTeamId));
}

/** Richtig/Falsch nach einem Buzzer: TV oder Darsteller, erster Treffer zählt. */
export function buzzerWertungActivityRoom(
  code: string,
  actorId: string,
  outcome: "richtig" | "falsch",
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => buzzerWertungActivity(room, actorId, outcome, now));
}

export function jokerActivityRoom(
  code: string,
  playerId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => jokerActivity(room, playerId, now));
}

export function verstossActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => verstossActivity(room, actorId, now));
}

export function removeActivityPlayerFromRoom(
  code: string,
  playerId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => removeActivityPlayer(room, playerId, now));
}

export function endActivityGameInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => endActivityGame(room, actorId, now));
}

/**
 * Testseam für die automatisierte Prüfung: HAUSBOARD_TEST_KARTE_MS setzt die
 * Kartenzeit beim Start der Runde kurz (z. B. 4000). Im Betrieb leer; der
 * Browser kann den Wert nicht setzen. Die Lobby-Auswahl bleibt sonst maßgeblich.
 */
function testKartenMs(): number | null {
  const raw = process.env.HAUSBOARD_TEST_KARTE_MS;
  if (!raw) return null;
  const wert = Number(raw);
  if (Number.isInteger(wert) && wert >= 500 && wert <= 60_000) return wert;
  return null;
}

/**
 * Testseam für die automatisierte Sieg-Prüfung: HAUSBOARD_TEST_START_FELD
 * setzt beim ersten Start eine Figur näher ans Ziel, z. B. „Lukas=27“
 * (0-basierter Index, 27 = Feld 28). Im Betrieb leer; der Browser kann den
 * Wert nicht setzen. Nach „Nochmal“ gilt wieder Start für alle.
 */
function testStartFelder(): Array<{ name: string; feld: number }> {
  const raw = process.env.HAUSBOARD_TEST_START_FELD;
  if (!raw) return [];
  const out: Array<{ name: string; feld: number }> = [];
  for (const part of raw.split(",")) {
    const match = /^([^=]{1,24})=([0-9]{1,2})$/.exec(part.trim());
    if (!match) continue;
    const feld = Number(match[2]);
    if (!Number.isInteger(feld) || feld < 0 || feld > 47) continue;
    out.push({ name: match[1]!.trim(), feld });
  }
  return out;
}

/** Zielpunktzahl für die Team-Partie; der Testwert ist nur für Prüfläufe da. */
function testZiel(): number | null {
  const raw = process.env.HAUSBOARD_TEST_ZIEL;
  if (!raw) return null;
  const wert = Number(raw);
  return Number.isInteger(wert) && wert >= 1 && wert <= 99 ? wert : null;
}

export function startActivityRoom(
  code: string,
  actorId: string,
  party = false,
  terms?: readonly ActivityTerm[],
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => {
    if (party) {
      const started = startActivity(room, actorId, now, Math.random, aktiveTerms(terms));
      const ziel = testZiel();
      return {
        ...started,
        party: true,
        zielPunkte: ziel ?? ACTIVITY_PARTY_ZIEL,
        teamDraw: room.teamDraw ?? null,
      };
    }
    let started = startBoardActivity(room, actorId, now, Math.random, aktiveTerms(terms));
    const startFelder = testStartFelder();
    if (startFelder.length > 0) {
      const ziel = started.brettLaenge - 1;
      const teams = started.teams.map((team) => {
        const mitglieder = started.players.filter((player) => player.teamId === team.id);
        const treffer = startFelder.find((entry) =>
          mitglieder.some((player) => player.name === entry.name),
        );
        return treffer ? { ...team, feld: Math.max(0, Math.min(ziel, treffer.feld)) } : team;
      });
      started = {
        ...started,
        teams,
        players: started.players.map((player) => {
          const team = teams.find((entry) => entry.id === player.teamId);
          return team ? { ...player, feld: team.feld ?? 0 } : player;
        }),
      };
    }
    const override = testKartenMs();
    started = override !== null ? { ...started, turnMs: override } : started;
    return started.modus === "klassik" ? activityBeginneZug(started, now) : started;
  });
}

/** Testrunde starten: Gegenrolle und ggf. eine Test-Person ergänzen. */
export function startTestRoundInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => startTestRound(room, actorId, now));
}

/** TV-Bedienung der Testrunde (Erraten, Weiter, Jury-Stimme, zurück zur Lobby). */
export function testActivityActionInRoom(
  code: string,
  actorId: string,
  action: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => testActivityAction(room, actorId, action, now));
}

/** Die eine Person führt die Testrunde am Handy weiter (Zugende). */
export function testWeiterActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => testActivityAction(room, actorId, "weiter", now));
}

/** Die eine Person beendet die Testrunde am Handy und kehrt in die Lobby zurück. */
export function testZurLobbyActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => testActivityAction(room, actorId, "zurLobby", now));
}

/** Testrunde beenden und aufgeräumt in die Lobby zurückkehren. */
export function endTestRoundInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => endTestRound(room, actorId, now));
}

/** Zufallsrad in der Lobby: verteilt die Personen gleichmäßig auf die Teams. */
export function spinActivityTeamsInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => spinActivityTeams(room, actorId, now));
}

/** „Nochmal“ im Team-Ablauf: gleiche Teams, Punkte auf null, direkt weiter. */
export function restartPartyActivityRoom(
  code: string,
  actorId: string,
  terms?: readonly ActivityTerm[],
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => restartPartyActivity(room, actorId, now, Math.random, aktiveTerms(terms)));
}

/** „Nochmal“ nach dem Sieg: dieselben Figuren und Farben, alle auf Start. */
export function restartBoardActivityRoom(
  code: string,
  actorId: string,
  terms?: readonly ActivityTerm[],
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => restartBoardActivity(room, actorId, now, Math.random, aktiveTerms(terms)));
}

/** „Zur Lobby“ nach dem Sieg: dieselben Figuren und Farben, alle bereit. */
export function returnBoardActivityToLobbyRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => returnBoardToLobby(room, actorId, now));
}

/** Die Person am Zug beendet ihre Karte vor Ablauf der Zeit. */
export function finishBoardCardInRoom(
  code: string,
  playerId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => finishBoardCard(room, playerId, now));
}

/** Ruhiger TV-Override in einer offenen Jury (nur Host). */
export function ueberschreibeJuryActivityRoom(
  code: string,
  actorId: string,
  outcome: "ok" | "verstoss",
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => ueberschreibeJuryActivity(room, actorId, outcome, now));
}

/** TV meldet prefers-reduced-motion; der Server kürzt die Auflösungsphase. */
export function setActivityReduziertInRoom(
  code: string,
  actorId: string,
  reduziert: boolean,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityReduziert(room, actorId, reduziert, now));
}

/**
 * Serverwurf für die Person, die dran ist. Der Testwert
 * HAUSBOARD_TEST_WURF (1–6) ist nur für die automatisierte Prüfung da und im
 * Betrieb leer; der Browser kann ihn nicht setzen.
 */
function wurfZufall(): () => number {
  const raw = process.env.HAUSBOARD_TEST_WURF;
  if (raw) {
    const wert = Number(raw);
    if (Number.isInteger(wert) && wert >= 1 && wert <= 6) {
      return () => (wert - 0.5) / 6;
    }
  }
  return Math.random;
}

export function rollBoardActivityRoom(
  code: string,
  playerId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => rollBoardActivity(room, playerId, now, wurfZufall()));
}

export function claimActivityPresenterInRoom(
  code: string,
  playerId: string,
  force = false,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => claimActivityPresenter(room, playerId, now, force));
}

export function answerActivityRoom(
  code: string,
  playerId: string,
  outcome: "richtig" | "weiter",
  termId?: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => answerActivity(room, playerId, outcome, now, termId));
}

/** „Erraten“ am Handy: öffnet die Anti-Schummel-Jury und stoppt den Timer. */
export function errateActivityRoom(
  code: string,
  playerId: string,
  termId?: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => errateActivity(room, playerId, now, termId));
}

/** Stimme in der Jury (ok oder verstoss). */
export function juryVoteActivityRoom(
  code: string,
  playerId: string,
  vote: ActivityJuryVote,
  termId?: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => voteActivityJury(room, playerId, vote, now, termId));
}

export function nextActivityTurnInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => nextActivityTurn(room, actorId, now));
}

export function resetActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => resetActivity(room, actorId, now));
}

export function subscribeActivity(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
