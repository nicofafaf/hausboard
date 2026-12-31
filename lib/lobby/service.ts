/**
 * Die eine Lobby für alles: Activity, Spiel, Bühne, Fernbedienung, Erinnerung,
 * Zug. Der Fernseher öffnet sie, bekommt einen vierstelligen Code mit QR und
 * leitet die Runde. Das Handy tippt den Code auf /verbinden und ist sofort im
 * passenden Ziel. Der Code bleibt gültig, solange die Lobby offen ist; eine
 * neue Lobby oder „Lobby schließen“ macht ihn ungültig.
 */
import {
  ACTIVITY_TURN_OPTIONS,
  publicActivity,
  type PublicActivityState,
} from "@/lib/activity/engine";
import {
  addActivityGuestInRoom,
  addActivityPlayer,
  addActivityTeamInRoom,
  assignActivityTeamInRoom,
  closeActivityRoom,
  deleteActivityTeamInRoom,
  endActivityGameInRoom,
  endTestRoundInRoom,
  getActivityRoom,
  buzzerWertungActivityRoom,
  latestActivityRoom,
  listActivityRooms,
  openTvActivityRoom,
  removeActivityPlayerFromRoom,
  renameActivityPlayerInRoom,
  renameActivityTeamInRoom,
  resetActivityRoom,
  restartBoardActivityRoom,
  restartPartyActivityRoom,
  returnBoardActivityToLobbyRoom,
  setActivityModusInRoom,
  setActivitySpielzeitInRoom,
  setActivityTeamCountInRoom,
  setActivityOffeneRundenInRoom,
  setActivityPauseAufloesungInRoom,
  setActivityReduziertInRoom,
  setActivityTurnMsInRoom,
  setActivityZaehlungInRoom,
  spinActivityTeamsInRoom,
  startActivityRoom,
  startTestRoundInRoom,
  testActivityActionInRoom,
  ueberschreibeJuryActivityRoom,
  verstossActivityRoom,
} from "@/lib/activity/runtime";
import {
  CONNECT_CODE_TTL_MS,
  CONNECT_TITLE,
  isConnectContext,
  type ConnectContext,
  type ConnectRole,
} from "@/lib/connect/code";
import {
  activityCarryBindings,
  allocateConnectCode,
  attachBindingToSession,
  bindingDeviceId,
  cleanupSessions,
  endSession,
  getSessionByCode,
  getSessionByKey,
  issueSession,
  listSessionBindings,
  releaseBinding,
  renameBinding,
  setBindingRole,
  type ConnectBinding,
  type ConnectSession,
} from "@/lib/connect/store";
import { GAMES, isGameId } from "@/lib/games/types";
import { getRoom, latestOpenRoom, openRoom, startGame } from "@/lib/games/runtime";
import { getClientView } from "@/lib/kopfgeld/engine";
import {
  closeKopfgeldRoom,
  getKopfgeldRoom,
  leaveKopfgeldPlayer,
  listKopfgeldRooms,
  openTvKopfgeldRoom,
} from "@/lib/kopfgeld/runtime";
import type { KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import { getClientView as getNullstundeClientView } from "@/lib/nullstunde/engine";
import {
  closeNullstundeRoom,
  getNullstundeRoom,
  leaveNullstundePlayer,
  listNullstundeRooms,
  openTvNullstundeRoom,
} from "@/lib/nullstunde/runtime";
import type { NullstundeTvSicht } from "@/lib/nullstunde/types";
import { getClientView as getSchwarzmarktClientView } from "@/lib/schwarzmarkt/engine";
import {
  closeSchwarzmarktRoom,
  getSchwarzmarktRoom,
  leaveSchwarzmarktPlayer,
  listSchwarzmarktRooms,
  openTvSchwarzmarktRoom,
} from "@/lib/schwarzmarkt/runtime";
import type { SmTvSicht } from "@/lib/schwarzmarkt/types";
import { revokeRemoteDevice } from "@/lib/tv/remoteServer";
import { APP_VERSION_LABEL } from "@/lib/version";
import {
  isLobbyKind,
  type LobbyDeviceView,
  type LobbyKind,
  type LobbyView,
} from "./kinds";

export {
  LOBBY_KINDS,
  LOBBY_KIND_LABEL,
  isLobbyKind,
  type LobbyKind,
  type LobbyDeviceView,
  type LobbyView,
} from "./kinds";

const ROLE_LABEL: Record<ConnectRole, string> = {
  activity: "Spieler",
  spieler: "Spieler",
  zuschauer: "Zuschauer",
  fernbedienung: "Fernbedienung",
};

/** Welche Rechte passen zu dieser Lobby? Nur diese lassen sich am TV umschalten. */
export function lobbyRoles(session: ConnectSession): ConnectRole[] {
  if (session.kind === "activity") return ["activity", "zuschauer"];
  if (
    session.kind === "spiel" ||
    session.kind === "kopfgeld" ||
    session.kind === "nullstunde" ||
    session.kind === "schwarzmarkt"
  ) {
    return ["spieler"];
  }
  return ["fernbedienung"];
}

function findBinding(session: ConnectSession, deviceId: string): ConnectBinding | undefined {
  return listSessionBindings(session.id).find((entry) => bindingDeviceId(entry) === deviceId);
}

function cleanDisplayName(raw: unknown): string {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 20) : "";
  return text;
}

function lobbyKey(kind: LobbyKind, tvId: string): string {
  return `lobby:${kind}:${tvId}`;
}

export function activityActorId(tvId: string): string {
  return `tv:${tvId}`;
}

function isDeliveredSession(session: ConnectSession | null): session is ConnectSession {
  return Boolean(session && session.endedAt === null && session.expiresAt > Date.now());
}

/** Der TV steht noch an einer Fernbedienung: live halten und Geräte zurückgeben. */
function revokeSessionDevices(session: ConnectSession): void {
  for (const binding of listSessionBindings(session.id)) {
    if (binding.remoteId) void revokeRemoteDevice(binding.remoteId);
  }
}

function viewSession(session: ConnectSession, tvId: string): LobbyView | null {
  if (!isDeliveredSession(session)) return null;
  const kind: LobbyKind =
    session.kind === "activity"
      ? "activity"
      : session.kind === "kopfgeld"
        ? "kopfgeld"
        : session.kind === "nullstunde"
          ? "nullstunde"
          : session.kind === "schwarzmarkt"
            ? "schwarzmarkt"
            : session.kind === "spiel"
          ? "spiel"
          : session.context === "remote"
            ? "fernbedienung"
            : (session.context as LobbyKind);
  if (!isLobbyKind(kind)) return null;

  let activity: PublicActivityState | null = null;
  if (session.kind === "activity") {
    const room = session.roomCode ? getActivityRoom(session.roomCode) : null;
    if (!room || room.closed) return null;
    if (room.phase === "ergebnis") return null;
    activity = publicActivity(room, "tv", Date.now());
  }

  let kopfgeld: KopfgeldTvSicht | null = null;
  if (session.kind === "kopfgeld" && session.roomCode) {
    const room = getKopfgeldRoom(session.roomCode);
    if (!room) return null;
    kopfgeld = getClientView(room, null, Date.now()) as KopfgeldTvSicht;
  }

  let nullstunde: NullstundeTvSicht | null = null;
  if (session.kind === "nullstunde" && session.roomCode) {
    const room = getNullstundeRoom(session.roomCode);
    if (!room) return null;
    nullstunde = getNullstundeClientView(room, null, Date.now()) as NullstundeTvSicht;
  }

  let schwarzmarkt: SmTvSicht | null = null;
  if (session.kind === "schwarzmarkt" && session.roomCode) {
    const room = getSchwarzmarktRoom(session.roomCode);
    if (!room) return null;
    schwarzmarkt = getSchwarzmarktClientView(room, null, Date.now()) as SmTvSicht;
  }

  let game: LobbyView["game"] = null;
  if (session.kind === "spiel" && session.roomCode) {
    const room = getRoom(session.roomCode);
    if (!room || room.finished || room.phase === "ergebnis") return null;
    game = {
      code: room.code,
      title: GAMES[room.game].title,
      href: `/spiele/${room.game}/${room.code}`,
      tvHref:
        room.game === "familieparty"
          ? `/tv/familieparty?code=${room.code}`
          : `/spiele/${room.game}/${room.code}/tv`,
      phase: room.phase,
    };
  }

  const now = Date.now();
  const bindings = listSessionBindings(session.id);
  const devices: LobbyDeviceView[] = [];
  for (const binding of bindings) {
    // Zuschauer sind kein Spieler – auch wenn ein zweites Handy derselben
    // Person noch als Spieler verbunden ist.
    const player =
      session.kind === "activity" && binding.role === "activity"
        ? (activity?.players.find((entry) => entry.id === binding.identityKey) ?? null)
        : null;
    const team = player && activity ? activity.teams.find((entry) => entry.id === player.teamId) ?? null : null;
    const online = player ? player.online : now - Math.max(binding.createdAt, session.lastSeenAt) < 15_000;
    devices.push({
      id: bindingDeviceId(binding),
      name: binding.name,
      role: binding.role,
      roleLabel: ROLE_LABEL[binding.role],
      teamId: player?.teamId ?? null,
      teamName: team?.name ?? null,
      online,
      isGuest: binding.viewerRole === "GUEST",
    });
  }

  return {
    code: session.code,
    kind,
    title: session.title,
    status: "open",
    sessionId: session.id,
    target: session.target,
    sessionKind: session.kind,
    roomCode: session.roomCode,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    devices,
    roles: lobbyRoles(session),
    activity,
    kopfgeld,
    nullstunde,
    schwarzmarkt,
    // Activity spielt ohne Rundenlimit; andere Spiele tragen ihre Runden selbst.
    rounds: [],
    turnOptions: ACTIVITY_TURN_OPTIONS,
    game,
    version: APP_VERSION_LABEL,
  };
}

/**
 * Die laufende Lobby dieses Fernsehers – oder null. Eine offene Activity-Runde
 * bekommt ihre Sitzung mit demselben Code, auch wenn sie anderswo entstand.
 */
export function currentLobby(tvId: string): LobbyView | null {
  cleanupSessions();
  const actor = activityActorId(tvId);

  // Activity: der jüngste offene Raum am TV, Code = Raum-Code.
  const room = latestActivityRoom();
  if (room && !room.closed && room.phase !== "ergebnis" && room.hostId === actor) {
    const existing = getSessionByKey(`activity:${room.code}`);
    const session =
      existing && existing.endedAt === null
        ? existing
        : issueSession({
            key: `activity:${room.code}`,
            code: room.code,
            kind: "activity",
            context: "activity",
            title: "Activity",
            roomCode: room.code,
            target: `/activity/${room.code}`,
            role: "activity",
            tvId,
            ttlMs: CONNECT_CODE_TTL_MS,
          });
    const view = viewSession(session, tvId);
    if (view) return view;
  }

    // KOPFGELD: der Raum gehört dem TV; der Code ist zugleich Raum- und Connect-Code.
  for (const room of listKopfgeldRooms()) {
    if (room.tvId !== tvId) continue;
    const session = getSessionByKey(`kopfgeld:${room.code}`);
    if (!session || session.endedAt !== null || session.expiresAt <= Date.now()) continue;
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  // NULLSTUNDE: wie KOPFGELD gehört der Raum dem TV, der Code ist Raum- und Connect-Code.
  for (const room of listNullstundeRooms()) {
    if (room.tvId !== tvId) continue;
    const session = getSessionByKey(`nullstunde:${room.code}`);
    if (!session || session.endedAt !== null || session.expiresAt <= Date.now()) continue;
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  // SCHWARZMARKT: wie NULLSTUNDE gehört der Raum dem TV, der Code ist Raum- und Connect-Code.
  for (const room of listSchwarzmarktRooms()) {
    if (room.tvId !== tvId) continue;
    const session = getSessionByKey(`schwarzmarkt:${room.code}`);
    if (!session || session.endedAt !== null || session.expiresAt <= Date.now()) continue;
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  for (const kind of ["spiel", "buehne", "fernbedienung", "erinnerung", "zug"] as const) {
    const session = getSessionByKey(lobbyKey(kind, tvId));

    if (!session) continue;
    if (session.endedAt !== null || session.expiresAt <= Date.now()) {
      if (session.endedAt === null) endSession(session, "expired");
      continue;
    }
    const view = viewSession(session, tvId);
    if (view) return view;
    endSession(session, "ended");
  }
  return null;
}

/** Öffnet die Lobby für ein Ziel. Eine alte Lobby endet dabei samt Code. */
export function openLobby(tvId: string, kind: LobbyKind, game?: string | null): LobbyView {
  // „Neue Partie“: Handys, die am TV hingen, bleiben verbunden und folgen in
  // die neue Lobby (auch wenn die alte Lobby eben geschlossen wurde).
  const carry = kind === "activity" ? activityCarryBindings(tvId) : [];
  closeLobby(tvId);
  const actor = activityActorId(tvId);

  if (kind === "activity") {
    // Erst den Code holen, dann den Raum mit genau diesem Code öffnen.
    const wanted = allocateConnectCode();
    const room = openTvActivityRoom(tvId, wanted);
    const session = issueSession({
      key: `activity:${room.code}`,
      code: room.code,
      kind: "activity",
      context: "activity",
      title: "Activity",
      roomCode: room.code,
      target: `/activity/${room.code}`,
      role: "activity",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) {
      for (const entry of carry) attachBindingToSession(entry.token, session.id);
      const seen = new Set<string>();
      for (const entry of carry) {
        if (seen.has(entry.identityKey)) continue;
        seen.add(entry.identityKey);
        addActivityPlayer(room.code, {
          id: entry.identityKey,
          name: entry.name,
          guest: entry.viewerRole === "GUEST",
        });
      }
      return viewSession(session, tvId) ?? view;
    }
  }

  if (kind === "kopfgeld") {
    const wanted = allocateConnectCode();
    const room = openTvKopfgeldRoom(tvId, wanted);
    const session = issueSession({
      key: `kopfgeld:${room.code}`,
      code: room.code,
      kind: "kopfgeld",
      context: "kopfgeld",
      title: "Kopfgeld",
      roomCode: room.code,
      target: `/kopfgeld/${room.code}`,
      role: "spieler",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  if (kind === "nullstunde") {
    const wanted = allocateConnectCode();
    const room = openTvNullstundeRoom(tvId, wanted);
    const session = issueSession({
      key: `nullstunde:${room.code}`,
      code: room.code,
      kind: "nullstunde",
      context: "nullstunde",
      title: "Nullstunde",
      roomCode: room.code,
      target: `/nullstunde/${room.code}`,
      role: "spieler",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  if (kind === "schwarzmarkt") {
    const wanted = allocateConnectCode();
    const room = openTvSchwarzmarktRoom(tvId, wanted);
    const session = issueSession({
      key: `schwarzmarkt:${room.code}`,
      code: room.code,
      kind: "schwarzmarkt",
      context: "schwarzmarkt",
      title: "Schwarzmarkt",
      roomCode: room.code,
      target: `/schwarzmarkt/${room.code}`,
      role: "spieler",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  if (kind === "spiel") {
    const wantedGame = game && isGameId(game) ? game : "familieparty";
    const host = { id: actor, name: "TV", guest: false };
    const existing = latestOpenRoom(Date.now(), wantedGame);
    const room =
      existing && existing.hostId === actor
        ? existing
        : openRoom(
            wantedGame,
            host,
            // FamilieParty am TV: der Fernseher ist Gastgeber, aber kein Spieler.
            wantedGame === "familieparty" ? { maxPlayers: 6, hostPlayer: false } : {},
          );
    const session = issueSession({
      key: lobbyKey("spiel", tvId),
      kind: "spiel",
      context: "spiel",
      title: GAMES[room.game].title,
      roomCode: room.code,
      target: `/spiele/${room.game}/${room.code}`,
      role: "spieler",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) return view;
  }

  const context: ConnectContext = kind === "fernbedienung" ? "remote" : kind;
  if (isConnectContext(context)) {
    const session = issueSession({
      key: lobbyKey(kind, tvId),
      kind: "remote",
      context,
      title: CONNECT_TITLE[context],
      target: "/fernbedienung/steuern",
      role: "fernbedienung",
      tvId,
      ttlMs: CONNECT_CODE_TTL_MS,
    });
    const view = viewSession(session, tvId);
    if (view) return view;
  }
  throw new Error("Diese Lobby lässt sich nicht öffnen.");
}

/** „Lobby schließen“: trennt alle Geräte und macht den Code ungültig. */
export function closeLobby(tvId: string, code?: string | null): boolean {
  let closed = false;
  const now = Date.now();
  const actor = activityActorId(tvId);

  // Alle offenen Activity-Räume dieses Fernsehers schließen – nicht nur den
  // jüngsten, sonst taucht nach dem Schließen der vorige Raum wieder als
  // Lobby auf (z. B. wenn eine Prüfung mitten in der Runde abbricht).
  for (const room of listActivityRooms()) {
    if (room.closed || room.hostId !== actor) continue;
    if (code && room.code !== code) continue;
    const session = getSessionByKey(`activity:${room.code}`);
    if (session && session.endedAt === null) {
      revokeSessionDevices(session);
      endSession(session, "ended", now);
    }
    closeActivityRoom(room.code);
    closed = true;
  }

  for (const room of listKopfgeldRooms()) {
    if (room.tvId !== tvId) continue;
    if (code && room.code !== code) continue;
    const session = getSessionByKey(`kopfgeld:${room.code}`);
    if (session && session.endedAt === null) {
      revokeSessionDevices(session);
      endSession(session, "ended", now);
    }
    closeKopfgeldRoom(room.code);
    closed = true;
  }

  for (const room of listNullstundeRooms()) {
    if (room.tvId !== tvId) continue;
    if (code && room.code !== code) continue;
    const session = getSessionByKey(`nullstunde:${room.code}`);
    if (session && session.endedAt === null) {
      revokeSessionDevices(session);
      endSession(session, "ended", now);
    }
    closeNullstundeRoom(room.code);
    closed = true;
  }

  for (const room of listSchwarzmarktRooms()) {
    if (room.tvId !== tvId) continue;
    if (code && room.code !== code) continue;
    const session = getSessionByKey(`schwarzmarkt:${room.code}`);
    if (session && session.endedAt === null) {
      revokeSessionDevices(session);
      endSession(session, "ended", now);
    }
    closeSchwarzmarktRoom(room.code);
    closed = true;
  }

  for (const kind of ["spiel", "buehne", "fernbedienung", "erinnerung", "zug"] as const) {
    const session = getSessionByKey(lobbyKey(kind, tvId));
    if (!session || session.endedAt !== null) continue;
    if (code && session.code !== code) continue;
    revokeSessionDevices(session);
    endSession(session, "ended", now);
    closed = true;
  }
  return closed;
}

export interface LobbyControlInput {
  tvId: string;
  code: string;
  action: string;
  rounds?: unknown;
  spielzeit?: unknown;
  turnMs?: unknown;
  device?: unknown;
  teamId?: unknown;
  teamCount?: unknown;
  player?: unknown;
  name?: unknown;
  role?: unknown;
  outcome?: unknown;
  modus?: unknown;
  zaehlung?: unknown;
  offenRunden?: unknown;
  pauseAufloesung?: unknown;
  reduziert?: unknown;
  party?: unknown;
  testAction?: unknown;
}

export function controlLobby(input: LobbyControlInput): { ok: boolean; error: string | null; lobby?: LobbyView | null } {
  const session = getSessionByCode(input.code);
  if (!session || session.tvId !== input.tvId) {
    return { ok: false, error: "Diese Lobby gehört nicht zu diesem Fernseher." };
  }
  if (session.endedAt !== null) return { ok: false, error: "Die Lobby ist geschlossen." };

  if (input.action === "close") {
    closeLobby(input.tvId, session.code);
    return { ok: true, error: null, lobby: null };
  }

  if (input.action === "kick") {
    const device = typeof input.device === "string" ? input.device : "";
    const binding = findBinding(session, device);
    if (!binding) return { ok: false, error: "Das Gerät ist nicht mehr verbunden." };
    releaseBinding(binding.token);
    if (binding.remoteId) void revokeRemoteDevice(binding.remoteId);
    if (session.kind === "activity" && session.roomCode) {
      // Ein zweiter Tab derselben Person bleibt Spieler, bis auch er getrennt ist.
      const stillBound = listSessionBindings(session.id).some(
        (entry) => entry.identityKey === binding.identityKey,
      );
      if (!stillBound) removeActivityPlayerFromRoom(session.roomCode, binding.identityKey);
    }
    if (session.kind === "kopfgeld" && session.roomCode) {
      const stillBound = listSessionBindings(session.id).some(
        (entry) => entry.identityKey === binding.identityKey,
      );
      if (!stillBound) leaveKopfgeldPlayer(session.roomCode, binding.identityKey);
    }
    if (session.kind === "nullstunde" && session.roomCode) {
      const stillBound = listSessionBindings(session.id).some(
        (entry) => entry.identityKey === binding.identityKey,
      );
      if (!stillBound) leaveNullstundePlayer(session.roomCode, binding.identityKey);
    }
    if (session.kind === "schwarzmarkt" && session.roomCode) {
      const stillBound = listSessionBindings(session.id).some(
        (entry) => entry.identityKey === binding.identityKey,
      );
      if (!stillBound) leaveSchwarzmarktPlayer(session.roomCode, binding.identityKey);
    }
    return { ok: true, error: null, lobby: currentLobby(input.tvId) };
  }

  if (input.action === "rename") {
    const device = typeof input.device === "string" ? input.device : "";
    const binding = findBinding(session, device);
    if (!binding) return { ok: false, error: "Das Gerät ist nicht mehr verbunden." };
    const name = cleanDisplayName(input.name);
    if (!name) return { ok: false, error: "Der Name fehlt." };
    renameBinding(binding.token, name);
    if (session.kind === "activity" && session.roomCode) {
      renameActivityPlayerInRoom(session.roomCode, binding.identityKey, name);
    }
    return { ok: true, error: null, lobby: currentLobby(input.tvId) };
  }

  if (input.action === "role") {
    const allowed = lobbyRoles(session);
    const nextRole = typeof input.role === "string" ? (input.role as ConnectRole) : null;
    if (!nextRole || !allowed.includes(nextRole)) {
      return { ok: false, error: "Diese Rolle passt nicht zur Lobby." };
    }
    const device = typeof input.device === "string" ? input.device : "";
    const binding = findBinding(session, device);
    if (!binding) return { ok: false, error: "Das Gerät ist nicht mehr verbunden." };
    if (binding.role === nextRole) return { ok: true, error: null, lobby: currentLobby(input.tvId) };

    if (session.kind === "activity" && session.roomCode) {
      const roomCode = session.roomCode;
      if (nextRole === "zuschauer") {
        setBindingRole(binding.token, "zuschauer");
        // Erst wenn kein Handy dieser Person mehr spielt, verlässt sie die Runde.
        const stillPlaying = listSessionBindings(session.id).some(
          (entry) => entry.identityKey === binding.identityKey && entry.role === "activity",
        );
        if (!stillPlaying) removeActivityPlayerFromRoom(roomCode, binding.identityKey);
      } else {
        const room = getActivityRoom(roomCode);
        if (!room || room.closed || room.phase === "ergebnis") {
          return { ok: false, error: "Die Lobby ist beendet." };
        }
        const joined = addActivityPlayer(roomCode, {
          id: binding.identityKey,
          name: binding.name,
          guest: binding.viewerRole === "GUEST",
        });
        if (!joined.room || joined.room.closed || joined.error) {
          return { ok: false, error: joined.error ?? "Die Lobby ist beendet." };
        }
        setBindingRole(binding.token, nextRole);
      }
    } else {
      setBindingRole(binding.token, nextRole);
    }
    return { ok: true, error: null, lobby: currentLobby(input.tvId) };
  }

  if (session.kind === "activity") {
    const roomCode = session.roomCode;
    if (!roomCode) return { ok: false, error: "Die Runde fehlt." };
    const actor = activityActorId(input.tvId);
    let result: { room: unknown; error: string | null };
    switch (input.action) {
      case "rounds":
        return { ok: false, error: "Activity spielt ohne Rundenlimit." };
      case "spielzeit":
        result = setActivitySpielzeitInRoom(roomCode, actor, Number(input.spielzeit));
        break;
      case "turnMs":
        result = setActivityTurnMsInRoom(roomCode, actor, Number(input.turnMs));
        break;
      case "modus":
        if (input.modus !== "klassik" && input.modus !== "solo" && input.modus !== "blitz") {
          return { ok: false, error: "Unbekannter Modus." };
        }
        result = setActivityModusInRoom(roomCode, actor, input.modus);
        break;
      case "zaehlung":
        if (input.zaehlung !== "felder" && input.zaehlung !== "punkte") {
          return { ok: false, error: "Unbekannte Zähl-Regel." };
        }
        result = setActivityZaehlungInRoom(roomCode, actor, input.zaehlung);
        break;
      case "offenRunden":
        result = setActivityOffeneRundenInRoom(roomCode, actor, input.offenRunden === true);
        break;
      case "pauseAufloesung":
        result = setActivityPauseAufloesungInRoom(roomCode, actor, input.pauseAufloesung === true);
        break;
      case "verstoss":
        result = verstossActivityRoom(roomCode, actor);
        break;
      case "addTeam":
        result = addActivityTeamInRoom(roomCode, actor);
        break;
      case "teamCount":
        result = setActivityTeamCountInRoom(roomCode, actor, Number(input.teamCount));
        break;
      case "addGuest":
        result = addActivityGuestInRoom(
          roomCode,
          actor,
          typeof input.name === "string" ? input.name : "",
          typeof input.teamId === "string" ? input.teamId : null,
        );
        break;
      case "removePlayer":
        result = removeActivityPlayerFromRoom(
          roomCode,
          typeof input.player === "string" ? input.player : "",
        );
        break;
      case "assignTeam":
        result = assignActivityTeamInRoom(
          roomCode,
          actor,
          typeof input.player === "string" ? input.player : "",
          typeof input.teamId === "string" ? input.teamId : "",
        );
        break;
      case "renameTeam":
        result = renameActivityTeamInRoom(
          roomCode,
          actor,
          typeof input.teamId === "string" ? input.teamId : "",
          typeof input.name === "string" ? input.name : "",
        );
        break;
      case "deleteTeam":
        result = deleteActivityTeamInRoom(
          roomCode,
          actor,
          typeof input.teamId === "string" ? input.teamId : "",
        );
        break;
      case "start":
        result = startActivityRoom(roomCode, actor, input.party === true);
        break;
      case "testrunde":
        result = startTestRoundInRoom(roomCode, actor);
        break;
      case "testAktion": {
        if (typeof input.testAction !== "string") return { ok: false, error: "Unbekannte Test-Aktion." };
        result = testActivityActionInRoom(roomCode, actor, input.testAction);
        break;
      }
      case "teamZufall":
        result = spinActivityTeamsInRoom(roomCode, actor);
        break;
      case "juryOverride": {
        if (input.outcome !== "ok" && input.outcome !== "verstoss") {
          return { ok: false, error: "Unbekannter Jury-Entscheid." };
        }
        result = ueberschreibeJuryActivityRoom(roomCode, actor, input.outcome);
        break;
      }
      case "reduziert":
        result = setActivityReduziertInRoom(roomCode, actor, input.reduziert === true);
        break;
      case "buzzerWertung": {
        if (input.outcome !== "richtig" && input.outcome !== "falsch") {
          return { ok: false, error: "Unbekannte Buzzer-Wertung." };
        }
        result = buzzerWertungActivityRoom(roomCode, actor, input.outcome);
        break;
      }
      case "end":
        result = endActivityGameInRoom(roomCode, actor);
        break;
      case "nochmal":
        result = getActivityRoom(roomCode)?.party
          ? restartPartyActivityRoom(roomCode, actor)
          : restartBoardActivityRoom(roomCode, actor);
        break;
      case "zurLobby":
        result = getActivityRoom(roomCode)?.testmodus
          ? endTestRoundInRoom(roomCode, actor)
          : getActivityRoom(roomCode)?.party
            ? resetActivityRoom(roomCode, actor)
            : returnBoardActivityToLobbyRoom(roomCode, actor);
        break;
      default:
        return { ok: false, error: "Diese Aktion kennt der TV nicht." };
    }
    return { ok: !result.error, error: result.error, lobby: currentLobby(input.tvId) };
  }

  if (session.kind === "spiel" && session.roomCode) {
    const actor = activityActorId(input.tvId);
    if (input.action === "start") {
      try {
        const room = getRoom(session.roomCode);
        if (!room) return { ok: false, error: "Die Runde fehlt." };
        if (room.hostId !== actor) return { ok: false, error: "Nur der Fernseher leitet die Lobby." };
        const started = startGame(session.roomCode, actor);
        return { ok: Boolean(started), error: started ? null : "Start nicht möglich.", lobby: currentLobby(input.tvId) };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "Start nicht möglich." };
      }
    }
    if (input.action === "end") {
      return { ok: true, error: null, lobby: currentLobby(input.tvId) };
    }
  }

  return { ok: false, error: "Diese Aktion kennt der TV nicht." };
}

