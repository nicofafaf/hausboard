/**
 * Server-Seite des Verbindens: Runden-Code ausgeben, prüfen, Handy binden und
 * die Bindung lösen. Rechte bleiben bei der bestehenden Anmeldung: die
 * TV-Rolle darf Codes ausgeben, Gäste bekommen nur Gastrechte.
 */
import {
  addActivityPlayer,
  getActivityRoom,
  latestActivityRoom,
  removeActivityPlayerFromRoom,
} from "@/lib/activity/runtime";
import { getRoom, latestOpenRoom } from "@/lib/games/runtime";
import { getKopfgeldRoom, joinKopfgeldPlayer, leaveKopfgeldPlayer } from "@/lib/kopfgeld/runtime";
import { getNullstundeRoom, joinNullstundePlayer, leaveNullstundePlayer } from "@/lib/nullstunde/runtime";
import {
  getSchwarzmarktRoom,
  joinSchwarzmarktPlayer,
  leaveSchwarzmarktPlayer,
} from "@/lib/schwarzmarkt/runtime";
import { GAMES, isGameId } from "@/lib/games/types";
import type { Viewer } from "@/lib/access";
import {
  CONNECT_CODE_TTL_MS,
  CONNECT_LIVE_TTL_MS,
  CONNECT_TITLE,
  connectAccess,
  connectTargetHref,
  isConnectCode,
  normalizeConnectCode,
  type ConnectContext,
  type ConnectErrorReason,
  type ConnectKind,
  type ConnectRole,
} from "./code";
import {
  activeBindingCount,
  bindSession,
  cleanupSessions,
  endSession,
  endedCodeInfo,
  getBindingRecord,
  getSession,
  getSessionByCode,
  getSessionByKey,
  issueSession,
  listSessionBindings,
  releaseBinding,
  touchSession,
  type ConnectBinding,
  type ConnectSession,
} from "./store";
import { createRemoteDevice, readGuestControl, revokeRemoteDevice } from "@/lib/tv/remoteServer";
import type { RemoteIdentity } from "@/lib/tv/remote";

export interface ConnectSessionView {
  active: true;
  sessionId: string;
  code: string;
  expiresAt: number;
  kind: ConnectKind;
  context: ConnectContext;
  title: string;
  target: string;
  role: ConnectRole;
  roomCode: string | null;
  boundCount: number;
}

export type ConnectIssueResult =
  | ConnectSessionView
  | { active: false; ended: true; reason: "ended" | "none" };

export interface IssueConnectInput {
  tvId: string;
  context: ConnectContext;
  roomCode?: string | null;
  game?: string | null;
  now?: number;
}

type LiveState = "live" | "ended" | "expired";

/** Läuft die Runde noch? Der Code gilt nur, solange sie läuft. */
function sessionLiveState(session: ConnectSession, now: number): LiveState {
  if (session.endedAt !== null) {
    return session.endedReason === "ended" ? "ended" : "expired";
  }
  if (session.expiresAt <= now) return "expired";
  if (session.kind === "activity") {
    const room = session.roomCode ? getActivityRoom(session.roomCode) : null;
    if (!room) return "expired";
    // Das Siegesbild bleibt offen, bis der TV „Nochmal“, „Zur Lobby“ oder
    // „Lobby schließen“ wählt: Handys bleiben dabei verbunden und spielen
    // danach mit denselben Figuren weiter.
    if (room.closed) return "ended";
    return "live";
  }
  if (session.kind === "spiel") {
    const room = session.roomCode ? getRoom(session.roomCode) : null;
    if (!room) return "expired";
    if (room.finished || room.phase === "ergebnis") return "ended";
    return "live";
  }
  if (session.kind === "kopfgeld") {
    const room = session.roomCode ? getKopfgeldRoom(session.roomCode, now) : null;
    if (!room) return "expired";
    if (room.ablaufAt <= now) return "ended";
    return "live";
  }
  if (session.kind === "nullstunde") {
    const room = session.roomCode ? getNullstundeRoom(session.roomCode, now) : null;
    if (!room) return "expired";
    if (room.ablaufAt <= now) return "ended";
    return "live";
  }
  if (session.kind === "schwarzmarkt") {
    const room = session.roomCode ? getSchwarzmarktRoom(session.roomCode, now) : null;
    if (!room) return "expired";
    if (room.ablaufAt <= now) return "ended";
    return "live";
  }
  return "live";
}

function ensureLive(session: ConnectSession, now: number): LiveState {
  const state = sessionLiveState(session, now);
  if (state !== "live") endSession(session, state, now);
  return state;
}

function toView(session: ConnectSession): ConnectSessionView {
  return {
    active: true,
    sessionId: session.id,
    code: session.code,
    expiresAt: session.expiresAt,
    kind: session.kind,
    context: session.context,
    title: session.title,
    target: session.target,
    role: session.role,
    roomCode: session.roomCode,
    boundCount: activeBindingCount(session),
  };
}

function issueActivity(tvId: string, roomCode: string | null | undefined, now: number): ConnectSession | null {
  const room = roomCode && /^\d{4}$/.test(roomCode)
    ? getActivityRoom(roomCode)
    : latestActivityRoom();
  if (!room || room.closed || room.phase === "ergebnis") {
    // Die Runde ist vorbei: ihr Code verfällt, die nächste bekommt einen neuen.
    const key = room ? `activity:${room.code}` : roomCode ? `activity:${roomCode}` : null;
    const previous = key ? getSessionByKey(key) : null;
    if (previous && previous.endedAt === null) endSession(previous, "ended", now);
    return null;
  }
  const existing = getSessionByKey(`activity:${room.code}`);
  if (existing && existing.endedAt === null && sessionLiveState(existing, now) !== "live") {
    endSession(existing, sessionLiveState(existing, now), now);
  }
  return issueSession({
    key: `activity:${room.code}`,
    // Der Lobby-Code ist zugleich der Raum-Code: eine Ziffernfolge für alles.
    code: room.code,
    kind: "activity",
    context: "activity",
    title: "Activity",
    roomCode: room.code,
    target: `/activity/${room.code}`,
    role: "activity",
    tvId,
    ttlMs: CONNECT_CODE_TTL_MS,
    now,
  });
}

function issueSpiel(
  tvId: string,
  roomCode: string | null | undefined,
  game: string | null | undefined,
  now: number,
): ConnectSession | null {
  const room =
    typeof roomCode === "string" && /^\d{6}$/.test(roomCode)
      ? getRoom(roomCode)
      : latestOpenRoom(now, isGameId(game ?? "") ? (game as never) : null);
  if (!room || room.finished || room.phase === "ergebnis") {
    if (roomCode) {
      const previous = getSessionByKey(`spiel:${roomCode}`);
      if (previous && previous.endedAt === null) endSession(previous, "ended", now);
    }
    return null;
  }
  const existing = getSessionByKey(`spiel:${room.code}`);
  if (existing && existing.endedAt === null && sessionLiveState(existing, now) !== "live") {
    endSession(existing, sessionLiveState(existing, now), now);
  }
  return issueSession({
    key: `spiel:${room.code}`,
    kind: "spiel",
    context: "spiel",
    title: GAMES[room.game].title,
    roomCode: room.code,
    target: `/spiele/${room.game}/${room.code}`,
    role: "spieler",
    tvId,
    ttlMs: CONNECT_CODE_TTL_MS,
    now,
  });
}

/**
 * Gibt den Code für die laufende Runde am TV aus. Für dieselbe Runde bleibt
 * derselbe Code gültig; eine neue Runde (oder eine beendete) bekommt einen
 * frischen Code. Ohne laufende Runde gibt es keinen Code.
 */
export function issueConnectSession(input: IssueConnectInput): ConnectIssueResult {
  const now = input.now ?? Date.now();
  cleanupSessions(now);

  if (input.context === "activity") {
    const session = issueActivity(input.tvId, input.roomCode, now);
    return session ? toView(session) : { active: false, ended: true, reason: "ended" };
  }
  if (input.context === "spiel") {
    const session = issueSpiel(input.tvId, input.roomCode, input.game, now);
    return session ? toView(session) : { active: false, ended: true, reason: "none" };
  }
  if (input.context === "auto") {
    const activity = latestActivityRoom();
    if (activity && activity.phase !== "ergebnis") {
      const session = issueActivity(input.tvId, activity.code, now);
      if (session) return toView(session);
    }
    const session = issueSpiel(input.tvId, null, null, now);
    return session ? toView(session) : { active: false, ended: true, reason: "none" };
  }

  // Fernbedienung, Bühne, Erinnerung, Zug und andere TV-Flächen: ein lebender
  // TV-Code je Fernseher. Er bleibt beim Wechsel zwischen TV-Seiten gültig und
  // verfällt, sobald der TV sich nicht mehr meldet.
  const session = issueSession({
    key: `live:${input.tvId}`,
    kind: "remote",
    context: input.context,
    title: CONNECT_TITLE[input.context],
    target: "/fernbedienung/steuern",
    role: "fernbedienung",
    tvId: input.tvId,
    ttlMs: CONNECT_LIVE_TTL_MS,
    now,
  });
  return toView(session);
}

export type RedeemConnectResult =
  | {
      ok: true;
      href: string;
      bindingToken: string;
      sessionId: string;
      title: string;
      kind: ConnectKind;
      role: ConnectRole;
      target: string;
      roomCode: string | null;
    }
  | { ok: false; status: number; reason: ConnectErrorReason };

function identityForViewer(viewer: Viewer, guestName?: string): {
  identityKey: string;
  viewerRole: string;
  name: string;
  remote: RemoteIdentity;
} {
  if (viewer.kind === "family") {
    return {
      identityKey: `p:${viewer.personId}`,
      viewerRole: viewer.role,
      name: viewer.name,
      remote: { personId: viewer.personId, name: viewer.name, role: viewer.role },
    };
  }
  // Gäste ohne Familiencode geben sich einmal selbst einen Namen.
  const name = cleanGuestName(guestName);
  return {
    identityKey: `g:${viewer.sessionId}`,
    viewerRole: "GUEST",
    name,
    remote: { personId: null, name, role: "GUEST" },
  };
}

export function cleanGuestName(raw: unknown): string {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 20) : "";
  return text || "Gast";
}

/**
 * Löst einen Runden-Code ein. Der Code bestimmt das Ziel und die Rolle; die
 * Rechte kommen aus der vorhandenen Anmeldung (TV, Admin, Familie, Gast).
 */
export async function redeemConnectCode(options: {
  viewer: Viewer;
  rawCode: string;
  deviceName?: string;
  deviceId?: string | null;
  replaceToken?: string | null;
  guestName?: string | null;
  qrGast?: boolean;
  now?: number;
}): Promise<RedeemConnectResult> {
  const now = options.now ?? Date.now();
  const { viewer } = options;
  if (viewer.kind === "family" && viewer.role === "TV") {
    return { ok: false, status: 403, reason: "invalid" };
  }
  const code = normalizeConnectCode(options.rawCode);
  if (code.length === 0) return { ok: false, status: 400, reason: "invalid" };
  if (!isConnectCode(code)) return { ok: false, status: 400, reason: "invalid" };

  cleanupSessions(now);
  const session = getSessionByCode(code);
  if (!session) {
    const ended = endedCodeInfo(code);
    if (ended) {
      return {
        ok: false,
        status: 410,
        reason: ended.reason === "released" || ended.reason === "ended" ? "ended" : "expired",
      };
    }
    return { ok: false, status: 400, reason: "invalid" };
  }

  const live = ensureLive(session, now);
  if (live !== "live") {
    return { ok: false, status: 410, reason: live };
  }

  const identity = identityForViewer(viewer, options.guestName ?? undefined);
  const qrGast = options.qrGast === true && identity.viewerRole === "GUEST";
  if (session.kind === "remote") {
    const guestControl = await readGuestControl();
    const access = connectAccess("remote", identity.viewerRole, guestControl);
    if (access === "locked" && !qrGast) return { ok: false, status: 403, reason: "locked" };
  }

  let role: ConnectRole = session.role;
  if (session.kind === "spiel") {
    const room = session.roomCode ? getRoom(session.roomCode) : null;
    if (room && (room.phase !== "lobby" || room.players.length >= 8)) {
      const isPlayer = room.players.some((player) => player.id === identity.identityKey);
      if (!isPlayer) role = "zuschauer";
    }
  }

  let remoteId: string | null = null;
  if (session.kind === "remote") {
    const device = await createRemoteDevice(identity.remote, {
      deviceName: options.deviceName,
      now,
      qrGast,
    });
    remoteId = device.id;
  }

  let kopfgeldName: string | null = null;
  if (session.kind === "kopfgeld" && session.roomCode) {
    const joined = joinKopfgeldPlayer(
      session.roomCode,
      { id: identity.identityKey, name: identity.name, istGast: identity.viewerRole === "GUEST" },
      now,
    );
    if (!joined.ok) {
      const grund = joined.grund ?? "FEHLT";
      return {
        ok: false,
        status: grund === "FEHLT" ? 410 : 409,
        reason: grund === "VOLL" ? "full" : grund === "LAEUFT" ? "running" : "expired",
      };
    }
    kopfgeldName = joined.name ?? identity.name;
  }

  let nullstundeName: string | null = null;
  if (session.kind === "nullstunde" && session.roomCode) {
    const joined = joinNullstundePlayer(
      session.roomCode,
      { id: identity.identityKey, name: identity.name, istGast: identity.viewerRole === "GUEST" },
      now,
    );
    if (!joined.ok) {
      const grund = joined.grund ?? "FEHLT";
      return {
        ok: false,
        status: grund === "FEHLT" ? 410 : 409,
        reason: grund === "VOLL" ? "full" : grund === "LAEUFT" ? "running" : "expired",
      };
    }
    nullstundeName = joined.name ?? identity.name;
  }

  let schwarzmarktName: string | null = null;
  if (session.kind === "schwarzmarkt" && session.roomCode) {
    const joined = joinSchwarzmarktPlayer(
      session.roomCode,
      { id: identity.identityKey, name: identity.name, istGast: identity.viewerRole === "GUEST" },
      now,
    );
    if (!joined.ok) {
      const grund = joined.grund ?? "FEHLT";
      return {
        ok: false,
        status: grund === "FEHLT" ? 410 : 409,
        reason: grund === "VOLL" ? "full" : grund === "LAEUFT" ? "running" : "expired",
      };
    }
    schwarzmarktName = joined.name ?? identity.name;
  }

  // Activity: Das Handy tritt nur als Spieler bei – Zuschauer bleiben draußen.
  // Team, Name und Gerät stehen am TV, noch bevor die Seite lädt. Wer eine
  // laufende Testrunde (nur eine Person) scannt, schaut ruhig zu, statt eine
  // falsche Meldung „Runde beendet“ zu sehen.
  if (session.kind === "activity" && session.roomCode && role === "activity") {
    const roomBefore = getActivityRoom(session.roomCode);
    if (
      roomBefore?.testmodus === true &&
      !roomBefore.players.some((player) => player.id === identity.identityKey)
    ) {
      role = "zuschauer";
    } else {
      const joined = addActivityPlayer(session.roomCode, {
        id: identity.identityKey,
        name: identity.name,
        guest: identity.viewerRole === "GUEST",
      });
      if (!joined.room || joined.room.closed || joined.error) {
        if (joined.error === "Warte, bis die Runde zu Ende ist.") {
          return { ok: false, status: 409, reason: "running" };
        }
        return { ok: false, status: 410, reason: "ended" };
      }
    }
  }

  // Ein zweites Handy derselben Person übernimmt den Namen, der am TV steht
  // (z. B. nach dem Umbenennen) – der Spieler behält seinen Namen.
  const roomAfterJoin =
    session.kind === "activity" && session.roomCode ? getActivityRoom(session.roomCode) : null;
  const playerAfterJoin = roomAfterJoin?.players.find((entry) => entry.id === identity.identityKey);
  const bindingName =
    session.kind === "kopfgeld" && kopfgeldName
      ? kopfgeldName
      : session.kind === "nullstunde" && nullstundeName
        ? nullstundeName
        : session.kind === "schwarzmarkt" && schwarzmarktName
          ? schwarzmarktName
          : session.kind === "activity" && playerAfterJoin
          ? playerAfterJoin.name
          : identity.name;

  const binding = bindSession(
    session,
    {
      identityKey: identity.identityKey,
      viewerRole: identity.viewerRole,
      name: bindingName,
    },
    {
      remoteId,
      role,
      now,
      deviceId: options.deviceId ?? null,
      replaceToken: options.replaceToken ?? null,
    },
  );

  return {
    ok: true,
    href: connectTargetHref(session.target, session.kind, viewer.kind),
    bindingToken: binding.token,
    sessionId: session.id,
    title: session.title,
    kind: session.kind,
    role,
    target: session.target,
    roomCode: session.roomCode,
  };
}

export type BindingState =
  | { state: "none" }
  | { state: "ended"; reason: string }
  | {
      state: "bound";
      binding: ConnectBinding;
      session: ConnectSession;
      href: string;
      title: string;
      kind: ConnectKind;
      role: ConnectRole;
      target: string;
      roomCode: string | null;
      boundCount: number;
    };

/** Prüft die Bindung dieses Handys. Endet die Runde, ist sie automatisch gelöst. */
export async function resolveBinding(
  token: string | null | undefined,
  viewer: Viewer | null,
  now: number = Date.now(),
): Promise<BindingState> {
  if (!token) return { state: "none" };
  const binding = getBindingRecord(token);
  if (!binding) return { state: "none" };
  if (!viewer) return { state: "none" };
  const identity = identityForViewer(viewer);
  if (binding.identityKey !== identity.identityKey) return { state: "none" };
  const session = getSession(binding.sessionId);
  if (binding.releasedAt !== null) {
    if (binding.remoteId) await revokeRemoteDevice(binding.remoteId);
    // „Trennen“ bei laufender Lobby ist etwas anderes als eine beendete Lobby.
    const reason = session && session.endedAt === null ? "released" : (session?.endedReason ?? "ended");
    return { state: "ended", reason };
  }
  if (!session) {
    if (binding.remoteId) await revokeRemoteDevice(binding.remoteId);
    return { state: "ended", reason: "ended" };
  }
  const live = ensureLive(session, now);
  if (live !== "live") {
    if (binding.remoteId) await revokeRemoteDevice(binding.remoteId);
    return { state: "ended", reason: live };
  }
  if (session.kind === "remote") touchSession(session, now, CONNECT_LIVE_TTL_MS);
  return {
    state: "bound",
    binding,
    session,
    href: connectTargetHref(session.target, session.kind, viewer.kind),
    title: session.title,
    kind: session.kind,
    role: binding.role,
    target: session.target,
    roomCode: session.roomCode,
    boundCount: activeBindingCount(session),
  };
}

/** Knopf „Trennen“: löst die Bindung und beendet ein Fernbedienungs-Gerät. */
export async function disconnectBinding(
  token: string | null | undefined,
  now: number = Date.now(),
): Promise<{ wasBound: boolean; remoteId: string | null; sessionEnded: boolean }> {
  if (!token) return { wasBound: false, remoteId: null, sessionEnded: false };
  const released = releaseBinding(token, now);
  if (!released) return { wasBound: false, remoteId: null, sessionEnded: false };
  if (released.binding.remoteId) await revokeRemoteDevice(released.binding.remoteId);
  // Activity: Die Person verlässt die Runde nur, wenn kein weiteres Handy
  // derselben Person (z. B. zweiter Tab im selben Profil) mehr verbunden ist.
  const session = getSession(released.binding.sessionId);
  if (session && session.kind === "activity" && session.roomCode) {
    const stillBound = listSessionBindings(session.id).some(
      (entry) => entry.identityKey === released.binding.identityKey,
    );
    if (!stillBound) removeActivityPlayerFromRoom(session.roomCode, released.binding.identityKey);
  }
  if (session && session.kind === "kopfgeld" && session.roomCode) {
    const stillBound = listSessionBindings(session.id).some(
      (entry) => entry.identityKey === released.binding.identityKey,
    );
    if (!stillBound) leaveKopfgeldPlayer(session.roomCode, released.binding.identityKey, now);
  }
  if (session && session.kind === "nullstunde" && session.roomCode) {
    const stillBound = listSessionBindings(session.id).some(
      (entry) => entry.identityKey === released.binding.identityKey,
    );
    if (!stillBound) leaveNullstundePlayer(session.roomCode, released.binding.identityKey, now);
  }
  if (session && session.kind === "schwarzmarkt" && session.roomCode) {
    const stillBound = listSessionBindings(session.id).some(
      (entry) => entry.identityKey === released.binding.identityKey,
    );
    if (!stillBound) leaveSchwarzmarktPlayer(session.roomCode, released.binding.identityKey, now);
  }
  return {
    wasBound: true,
    remoteId: released.binding.remoteId,
    sessionEnded: released.sessionEnded,
  };
}

/** Der TV fragt leise nach: gilt sein Code noch und wie viele Handys hängen dran? */
export function tvSessionStatus(
  sessionId: string | null | undefined,
  tvId: string,
  now: number = Date.now(),
): { active: boolean; boundCount: number; expiresAt: number; code: string | null } {
  if (!sessionId) return { active: false, boundCount: 0, expiresAt: 0, code: null };
  const session = getSession(sessionId);
  if (!session || session.tvId !== tvId) {
    return { active: false, boundCount: 0, expiresAt: 0, code: null };
  }
  const live = ensureLive(session, now);
  if (live !== "live") return { active: false, boundCount: 0, expiresAt: 0, code: null };
  if (session.kind === "remote") touchSession(session, now, CONNECT_LIVE_TTL_MS);
  return {
    active: true,
    boundCount: activeBindingCount(session),
    expiresAt: session.expiresAt,
    code: session.code,
  };
}


