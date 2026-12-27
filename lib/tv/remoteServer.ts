/**
 * Server-Seite der TV-Fernbedienung: Kopplungscode, Rechte, Befehle und der
 * gemeldete TV-Bildschirm. Alle Prüfungen passieren hier – das Handy bekommt
 * nie mehr Rechte, als die aktuelle Anmeldung und die Gastfreigabe erlauben.
 */
import { randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "../db";
import { tokenHash } from "../sessionToken";
import { todayKey } from "../date";
import { buildTaskViews } from "../haushalt/board";
import { loadSnapshot } from "../repo";
import {
  PAIR_CODE_LENGTH,
  TV_REMOTE_COOKIE,
  TV_REMOTE_COOKIE_MAX_AGE,
  TV_REMOTE_COOKIE_OPTIONS,
  TV_REMOTE_MS,
  applyRemoteCommand,
  canToggleGuestControl,
  controllerActive,
  defaultRemoteState,
  isPairCode,
  isRemoteArea,
  isRemoteFocus,
  normalizePairCode,
  pairCodeExpiresAt,
  parseTvScreenReport,
  remoteAccess,
  remoteUsable,
  stateView,
  tvOnline,
  VOLUME_DEFAULT,
  type RemoteIdentity,
  type RemotePoll,
  type RemotePreview,
  type RemoteStateView,
  type RemoteTaskView,
  type TvRemoteArea,
  type TvRemoteCommand,
  type TvRemoteMode,
  type TvRemoteNav,
  type TvRemoteState,
  type TvScreenReport,
} from "./remote";
import { setTvStage } from "./buehne";
import { isTvMirrorPath } from "./startCards";
import { pairPresenceFor, type TvPairPresence } from "./pairing";

/** Einstellung: dürfen Gäste den TV steuern? Vorgabe nein. */
export const GUEST_CONTROL_KEY = "tv.guestControl";
/** Eine Zeile je Haushalt, wie bei TvStage. */
export const TV_REMOTE_STATE_ID = "haushalt";
export const TV_SCREEN_ID = "haushalt";

type RemoteRow = {
  seq: number;
  focus: string;
  mode: string;
  nav: string | null;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  taskId: string | null;
  taskTitle: string | null;
  taskMeta: string | null;
  controllerName: string | null;
  controllerAt: Date | null;
};

export interface RemoteStateRead {
  state: TvRemoteState;
  controllerName: string | null;
  controllerAt: number | null;
}

function navOf(value: string | null): TvRemoteNav | null {
  if (value === "start" || value === "back") return value;
  if (value && /^open:(heute|essen|haus|tv|spiele)$/.test(value)) return value as TvRemoteNav;
  if (value && value.startsWith("goto:")) {
    return isTvMirrorPath(value.slice(5)) ? (value as TvRemoteNav) : null;
  }
  return null;
}

function toState(row: RemoteRow | null): TvRemoteState {
  const base = defaultRemoteState();
  if (!row) return base;
  return {
    seq: Number.isInteger(row.seq) ? row.seq : 0,
    focus: isRemoteFocus(row.focus) ? row.focus : base.focus,
    mode: row.mode === "start" ? "start" : "areas",
    nav: navOf(row.nav),
    volume: Number.isFinite(row.volume) ? row.volume : VOLUME_DEFAULT,
    paused: row.paused === true,
    screenOn: row.screenOn !== false,
    taskId: row.taskId ?? null,
    taskTitle: row.taskTitle ?? null,
    taskMeta: row.taskMeta ?? null,
  };
}

/** Das zuletzt gekoppelte, noch gültige Handy ist der Steuerer. */
async function latestRemote(now: number = Date.now()) {
  return prisma.tvRemote.findFirst({
    where: { expiresAt: { gt: new Date(now) } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

// --- Gast-Freigabe ----------------------------------------------------------

export async function readGuestControl(): Promise<boolean> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: GUEST_CONTROL_KEY } });
    return row?.value === "1";
  } catch {
    return false;
  }
}

export async function writeGuestControl(allow: boolean): Promise<boolean> {
  await prisma.setting.upsert({
    where: { key: GUEST_CONTROL_KEY },
    create: { key: GUEST_CONTROL_KEY, value: allow ? "1" : "0" },
    update: { value: allow ? "1" : "0" },
  });
  return allow;
}

// --- Kopplungscode am TV ----------------------------------------------------

export interface IssuedPairCode {
  code: string;
  expiresAt: number;
}

/**
 * Erzeugt einen neuen fünfstelligen Code für dieses TV-Gerät. Ein älterer,
 * noch nicht benutzter Code verfällt sofort. Gespeichert wird nur der Hash.
 */
export async function issuePairCode(tvId: string, now: number = Date.now()): Promise<IssuedPairCode> {
  const code = String(randomInt(0, 10 ** PAIR_CODE_LENGTH)).padStart(PAIR_CODE_LENGTH, "0");
  const expiresAt = new Date(pairCodeExpiresAt(now));
  await prisma.$transaction([
    prisma.tvPairCode.updateMany({
      where: { tvId, usedAt: null },
      data: { usedAt: new Date(now) },
    }),
    prisma.tvPairCode.create({
      data: { tvId, codeHash: tokenHash(code), expiresAt },
    }),
  ]);
  return { code, expiresAt: expiresAt.getTime() };
}

/** Gibt es für dieses TV-Gerät gerade einen frischen, unbenutzten Code? */
export async function hasActivePairCode(tvId: string, now: number = Date.now()): Promise<boolean> {
  const count = await prisma.tvPairCode.count({
    where: { tvId, usedAt: null, expiresAt: { gt: new Date(now) } },
  });
  return count > 0;
}

/** Wie viele Handys gerade mit dem TV gekoppelt sind (nicht abgelaufen)? */
export async function countPairedRemotes(now: number = Date.now()): Promise<number> {
  return prisma.tvRemote.count({ where: { expiresAt: { gt: new Date(now) } } });
}

/**
 * Was der TV rund um die Kopplung zeigt – ohne den Code zu verraten:
 * gekoppelt, wartet auf einen Code, Code abgelaufen oder kein Code.
 */
export async function readTvPairPresence(now: number = Date.now()): Promise<TvPairPresence> {
  const [pairedCount, activeCodes, expiredCodes] = await Promise.all([
    countPairedRemotes(now),
    prisma.tvPairCode.count({
      where: { usedAt: null, expiresAt: { gt: new Date(now) } },
    }),
    prisma.tvPairCode.count({
      where: {
        usedAt: null,
        expiresAt: { gte: new Date(now - 10 * 60 * 1000), lte: new Date(now) },
      },
    }),
  ]);
  return pairPresenceFor({ pairedCount, activeCodes, expiredCodes });
}

export type PairResult =
  | { ok: true }
  | { ok: false; reason: "locked" | "invalid" | "expired" | "no-code" };

type RemoteRowLike = { id: string };

/**
 * Legt das dauerhafte Gerät für dieses Handy an und setzt das Cookie. Der
 * Aufrufer prüft die Rechte vorher (Kopplung oder Runden-Code).
 */
export async function createRemoteDevice(
  identity: RemoteIdentity,
  options: { deviceName?: string; now?: number } = {},
): Promise<{ token: string; id: string }> {
  const now = options.now ?? Date.now();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + TV_REMOTE_MS);
  const row = (await prisma.tvRemote.create({
    data: {
      tokenHash: tokenHash(token),
      personId: identity.personId,
      name: identity.name.slice(0, 60),
      role: String(identity.role),
      deviceName: options.deviceName?.slice(0, 80) ?? null,
      expiresAt,
    },
  })) as RemoteRowLike;
  const store = await cookies();
  store.set(TV_REMOTE_COOKIE, token, {
    ...TV_REMOTE_COOKIE_OPTIONS,
    // Im lokalen HTTP-Betrieb muss das Cookie ankommen; live bleibt es secure.
    secure: process.env.NODE_ENV === "production",
    maxAge: TV_REMOTE_COOKIE_MAX_AGE,
  });
  return { token, id: row.id };
}

/** Beendet ein Fernbedienungs-Gerät, etwa wenn die Runde endet oder der Knopf trennt. */
export async function revokeRemoteDevice(id: string): Promise<void> {
  await prisma.tvRemote.deleteMany({ where: { id } }).catch(() => undefined);
}

/** Prüft den Code vom TV und legt das dauerhafte Gerät für dieses Handy an. */
export async function pairRemoteDevice(
  identity: RemoteIdentity,
  rawCode: string,
  options: { deviceName?: string; now?: number } = {},
): Promise<PairResult> {
  const now = options.now ?? Date.now();
  const guestControl = await readGuestControl();
  const access = remoteAccess(identity.role, guestControl);
  if (access !== "resident" && access !== "guest-allowed") return { ok: false, reason: "locked" };

  const code = normalizePairCode(rawCode);
  if (!isPairCode(code)) return { ok: false, reason: "invalid" };

  const candidates = await prisma.tvPairCode.findMany({
    where: { usedAt: null, expiresAt: { gt: new Date(now) } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const hash = tokenHash(code);
  const match = candidates.find((entry: { codeHash: string }) => entry.codeHash === hash);
  if (!match) {
    // Gab es überhaupt einen gültigen Code? Dann war die Eingabe falsch.
    if (candidates.length > 0) return { ok: false, reason: "invalid" };
    // Kein gültiger Code: war kürzlich einer abgelaufen oder wurde noch
    // keiner gezeigt? Alte Codes aus früheren Sitzungen zählen nicht, sonst
    // gäbe es den Zustand „kein Code“ nie.
    const recentlyExpired = await prisma.tvPairCode.count({
      where: {
        usedAt: null,
        expiresAt: { gte: new Date(now - 10 * 60 * 1000), lte: new Date(now) },
      },
    });
    return { ok: false, reason: recentlyExpired > 0 ? "expired" : "no-code" };
  }

  // Genau einmal: Wer den Code zuerst einlöst, bekommt das Gerät. Ein
  // gleichzeitiger zweiter Versuch mit demselben Code verliert.
  const claim = await prisma.tvPairCode.updateMany({
    where: { id: match.id, usedAt: null },
    data: { usedAt: new Date(now) },
  });
  if (claim.count !== 1) return { ok: false, reason: "invalid" };

  await createRemoteDevice(identity, { deviceName: options.deviceName, now });
  return { ok: true };
}

/** Das gekoppelte Gerät hinter dem Cookie dieses Handys; sonst null. */
export async function currentRemote(now: number = Date.now()) {
  const store = await cookies();
  const token = store.get(TV_REMOTE_COOKIE)?.value;
  if (!token) return null;
  const row = await prisma.tvRemote.findUnique({ where: { tokenHash: tokenHash(token) } });
  if (!row) return null;
  if (row.expiresAt.getTime() <= now) return null;
  return row;
}

export async function remotePaired(
  identity: RemoteIdentity,
  guestControl: boolean,
  now: number = Date.now(),
): Promise<boolean> {
  const remote = await currentRemote(now);
  return remoteUsable(remote, identity, guestControl, now);
}

// --- Zustand lesen und schreiben --------------------------------------------

export async function readRemoteState(): Promise<RemoteStateRead> {
  const row = await prisma.tvRemoteState.findUnique({ where: { id: TV_REMOTE_STATE_ID } });
  return {
    state: toState(row),
    controllerName: row?.controllerName ?? null,
    controllerAt: row?.controllerAt ? row.controllerAt.getTime() : null,
  };
}

export type CommandOutcome =
  | { ok: true; state: RemoteStateView; controllerName: string | null }
  | { ok: false; status: number; reason: "locked" | "unpaired" }
  | { ok: false; status: number; reason: "controller"; controllerName: string };

/**
 * Führt einen Befehl aus. Rechte und Kopplung werden bei jedem Befehl neu
 * geprüft; mehrere gekoppelte Handys dürfen abwechselnd steuern.
 */
export async function executeRemoteCommand(
  identity: RemoteIdentity,
  command: TvRemoteCommand,
  now: number = Date.now(),
): Promise<CommandOutcome> {
  const guestControl = await readGuestControl();
  const access = remoteAccess(identity.role, guestControl);
  if (access !== "resident" && access !== "guest-allowed") {
    return { ok: false, status: 403, reason: "locked" };
  }
  const remote = await currentRemote(now);
  if (!remoteUsable(remote, identity, guestControl, now)) {
    return { ok: false, status: 403, reason: "unpaired" };
  }
  // Nur das zuletzt gekoppelte Handy steuert. Das andere sieht nur zu.
  const newest = await latestRemote(now);
  if (newest && remote && newest.id !== remote.id) {
    return { ok: false, status: 409, reason: "controller", controllerName: newest.name };
  }

  const current = await readRemoteState();
  const result = applyRemoteCommand(current.state, command);
  const at = new Date(now);
  const controllerName = identity.name.slice(0, 60);
  await writeRemoteState(result.state, controllerName, at);

  if (result.stage) {
    // Dieselbe TvStage wie bei den bisherigen Knöpfen: Der TV liest sie
    // ohnehin alle 100 ms und blendet den Bereich weich ein.
    await setTvStage(result.stage, identity.personId);
  }

  await prisma.tvRemote
    .updateMany({ where: { id: remote!.id }, data: { lastUsedAt: at } })
    .catch(() => undefined);

  return { ok: true, state: stateView(result.state), controllerName };
}

/** Schreibt einen Fernbedienungs-Zustand; eine Zeile je Haushalt. */
async function writeRemoteState(
  state: TvRemoteState,
  controllerName: string | null,
  at: Date,
): Promise<void> {
  const data = {
    seq: state.seq,
    focus: state.focus,
    mode: state.mode,
    nav: state.nav,
    volume: state.volume,
    paused: state.paused,
    screenOn: state.screenOn,
    taskId: state.taskId,
    taskTitle: state.taskTitle,
    taskMeta: state.taskMeta,
    controllerName,
    controllerAt: controllerName ? at : null,
  };
  await prisma.tvRemoteState.upsert({
    where: { id: TV_REMOTE_STATE_ID },
    create: { id: TV_REMOTE_STATE_ID, ...data },
    update: data,
  });
}

/**
 * Physische Pfeiltasten direkt am TV: derselbe Zustand wie über die
 * Fernbedienung, aber ohne „wer steuert“ – der TV bedient sich selbst.
 */
export async function executeLocalTvCommand(
  command: TvRemoteCommand,
  now: number = Date.now(),
  options: { keepController?: boolean } = {},
): Promise<RemoteStateView> {
  const current = await readRemoteState();
  const result = applyRemoteCommand(current.state, command);
  const keepName = options.keepController ? current.controllerName : null;
  const keepAt =
    options.keepController && current.controllerAt !== null
      ? new Date(current.controllerAt)
      : new Date(now);
  await writeRemoteState(result.state, keepName, keepAt);
  if (result.stage) await setTvStage(result.stage, null);
  return stateView(result.state);
}

// --- Was der TV meldet ------------------------------------------------------

export async function reportTvScreen(
  report: TvScreenReport,
  tvId: string | null,
): Promise<void> {
  await prisma.tvScreenReport.upsert({
    where: { id: TV_SCREEN_ID },
    create: {
      id: TV_SCREEN_ID,
      stage: report.stage,
      title: report.title,
      hint: report.hint,
      volume: report.volume,
      paused: report.paused,
      screenOn: report.screenOn,
      tvId,
    },
    update: {
      stage: report.stage,
      title: report.title,
      hint: report.hint,
      volume: report.volume,
      paused: report.paused,
      screenOn: report.screenOn,
      tvId,
    },
  });
}

export async function readTvScreen(now: number = Date.now()): Promise<RemotePreview | null> {
  const row = await prisma.tvScreenReport.findUnique({ where: { id: TV_SCREEN_ID } });
  if (!row) return null;
  return {
    stage: row.stage,
    title: row.title,
    hint: row.hint,
    volume: row.volume,
    paused: row.paused,
    screenOn: row.screenOn,
    online: tvOnline(row.updatedAt, now),
  };
}

/** Für den TV selbst: was das Handy zuletzt verlangt hat (ohne Namen im Klartext). */
export async function readTvRemoteView(): Promise<{
  seq: number;
  focus: TvRemoteArea | string;
  mode: TvRemoteMode;
  nav: TvRemoteNav | null;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  taskId: string | null;
  taskTitle: string | null;
  taskMeta: string | null;
  controllerName: string | null;
  controllerAt: number | null;
}> {
  const { state, controllerName, controllerAt } = await readRemoteState();
  return {
    ...stateView(state),
    controllerName,
    controllerAt,
  };
}

// --- Offene Aufgaben für die Fernbedienung ----------------------------------

export async function loadRemoteTasks(limit = 6): Promise<RemoteTaskView[]> {
  try {
    const dayKey = todayKey();
    const snapshot = await loadSnapshot(dayKey);
    return buildTaskViews(snapshot)
      .filter((task) => task.due && !task.completedInPeriod && !task.voluntary)
      .sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
        if (a.points !== b.points) return b.points - a.points;
        return a.title.localeCompare(b.title, "de");
      })
      .slice(0, limit)
      .map((task) => ({
        id: task.id,
        title: task.title,
        meta: [task.areaName, task.points > 0 ? `${task.points} Punkte` : null]
          .filter(Boolean)
          .join(" · "),
      }));
  } catch {
    return [];
  }
}

// --- Die eine Antwort für das Handy -----------------------------------------

export async function readRemotePoll(
  identity: RemoteIdentity,
  now: number = Date.now(),
  knownGuestControl?: Awaited<ReturnType<typeof readGuestControl>>,
): Promise<RemotePoll> {
  const guestControl = knownGuestControl ?? (await readGuestControl());
  const access = remoteAccess(identity.role, guestControl);
  const allowed = access === "resident" || access === "guest-allowed";
  if (!allowed) {
    return {
      allowed: false,
      access,
      guestControl,
      paired: false,
      state: null,
      preview: null,
      controllerName: null,
      tasks: [],
    };
  }

  const paired = await remotePaired(identity, guestControl, now);
  if (!paired) {
    return {
      allowed: true,
      access,
      guestControl,
      paired: false,
      tvPair: await readTvPairPresence(now),
      state: null,
      preview: null,
      controllerName: null,
      tasks: [],
    };
  }

  const me = await currentRemote(now);
  const newest = await latestRemote(now);
  const [remote, preview, tasks] = await Promise.all([
    readRemoteState(),
    readTvScreen(now),
    loadRemoteTasks(),
  ]);
  const canControl = !newest || !me || newest.id === me.id;

  return {
    allowed: true,
    access,
    guestControl,
    paired: true,
    tvPair: "paired",
    state: stateView(remote.state),
    preview,
    // Das zuletzt gekoppelte Handy bekommt das Kommando; das andere zeigt
    // ruhig, wer gerade steuert.
    controllerName: !canControl
      ? (newest?.name ?? null)
      : controllerActive(remote.controllerAt, now) && remote.controllerName
        ? remote.controllerName
        : null,
    canControl,
    tasks,
  };
}

export { canToggleGuestControl, parseTvScreenReport };
