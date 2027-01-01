/**
 * Server-Seite der TV-Fernbedienung: Kopplungscode, Rechte, Befehle und der
 * gemeldete TV-Bildschirm. Alle Prüfungen passieren hier – das Handy bekommt
 * nie mehr Rechte, als die aktuelle Anmeldung und die Gastfreigabe erlauben.
 */
import { randomBytes } from "node:crypto";
import { publishBuehne } from "@/lib/events";
import { cookies } from "next/headers";
import { prisma } from "../db";
import { tokenHash } from "../sessionToken";
import { todayKey } from "../date";
import { buildTaskViews } from "../haushalt/board";
import { loadSnapshot } from "../repo";
import {
  TV_REMOTE_COOKIE,
  TV_REMOTE_COOKIE_MAX_AGE,
  TV_REMOTE_COOKIE_OPTIONS,
  TV_REMOTE_MS,
  applyRemoteCommand,
  canToggleGuestControl,
  controllerActive,
  defaultRemoteState,
  isRemoteArea,
  isRemoteFocus,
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
  type TvRemoteArea,
  type TvRemoteCommand,
  type TvRemoteMode,
  type TvRemoteNav,
  type TvRemoteState,
  type TvScreenReport,
} from "./remote";
import { setTvStage } from "./buehne";
import { buildRemoteTaskPage, type RemoteTaskPage, type RemoteTaskQuery } from "./remoteTasks";
import { isTvMirrorPath } from "./startCards";
export type TvPairPresence = "code" | "paired" | "expired" | "no-code";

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
  if (value && /^open:(heute|alltag|kueche|spiele|haus)$/.test(value)) return value as TvRemoteNav;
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
  publishBuehne({ guestControl: allow });
  return allow;
}

// --- Gekoppelte Handys ------------------------------------------------------

/** Wie viele Handys gerade mit dem TV gekoppelt sind (nicht abgelaufen)? */
export async function countPairedRemotes(now: number = Date.now()): Promise<number> {
  return prisma.tvRemote.count({ where: { expiresAt: { gt: new Date(now) } } });
}

/**
 * Was der TV über gekoppelte Handys zeigt – ohne einen Code zu verraten.
 * Den Verbindungscode vergibt das gemeinsame Verbinden (/api/connect/issue).
 */
export async function readTvPairPresence(now: number = Date.now()): Promise<TvPairPresence> {
  const pairedCount = await countPairedRemotes(now);
  return pairedCount > 0 ? "paired" : "no-code";
}

type RemoteRowLike = { id: string };

/**
 * Legt das dauerhafte Gerät für dieses Handy an und setzt das Cookie. Der
 * Aufrufer prüft die Rechte vorher (Kopplung oder Runden-Code).
 */
export async function createRemoteDevice(
  identity: RemoteIdentity,
  options: { deviceName?: string; now?: number; qrGast?: boolean } = {},
): Promise<{ token: string; id: string }> {
  const now = options.now ?? Date.now();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + TV_REMOTE_MS);
  const row = (await prisma.tvRemote.create({
    data: {
      tokenHash: tokenHash(token),
      personId: identity.personId,
      name: identity.name.slice(0, 60),
      role: options.qrGast === true && identity.role === "GUEST" ? "GUEST_QR" : String(identity.role),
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
  publishBuehne();
  return { token, id: row.id };
}

/** Beendet ein Fernbedienungs-Gerät, etwa wenn die Runde endet oder der Knopf trennt. */
export async function revokeRemoteDevice(id: string): Promise<void> {
  await prisma.tvRemote.deleteMany({ where: { id } }).catch(() => undefined);
  publishBuehne();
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
  const remote = await currentRemote(now);
  const qrGast = remote?.role === "GUEST_QR" && identity.role === "GUEST";
  if (!qrGast && access !== "resident" && access !== "guest-allowed") {
    return { ok: false, status: 403, reason: "locked" };
  }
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
  publishBuehne();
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
  // Der Bericht kommt im Sekundentakt von der TV-Seite. Nur eine echte
  // Änderung (Bereich, Titel, Hinweis, Bildschirm) ist ein Signal wert –
  // sonst würden sich die TV-Seiten gegenseitig jede Sekunde neu abfragen.
  const vorher = await prisma.tvScreenReport
    .findUnique({ where: { id: TV_SCREEN_ID } })
    .catch(() => null);
  const gleich =
    vorher !== null &&
    vorher.stage === report.stage &&
    vorher.title === report.title &&
    vorher.hint === report.hint &&
    vorher.volume === report.volume &&
    vorher.paused === report.paused &&
    vorher.screenOn === report.screenOn &&
    vorher.tvId === tvId;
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
  if (!gleich) publishBuehne();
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

// --- Die eine Antwort für das Handy -----------------------------------------

export async function readRemotePoll(
  identity: RemoteIdentity,
  now: number = Date.now(),
  knownGuestControl?: Awaited<ReturnType<typeof readGuestControl>>,
): Promise<RemotePoll> {
  const guestControl = knownGuestControl ?? (await readGuestControl());
  const access = remoteAccess(identity.role, guestControl);
  const remoteNow = await currentRemote(now);
  const qrGast = remoteNow?.role === "GUEST_QR" && identity.role === "GUEST";
  const allowed = access === "resident" || access === "guest-allowed" || qrGast;
  if (!allowed) {
    return {
      allowed: false,
      access,
      guestControl,
      paired: false,
      state: null,
      preview: null,
      controllerName: null,
    };
  }

  const paired = remoteUsable(remoteNow, identity, guestControl, now);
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
    };
  }

  const me = await currentRemote(now);
  const newest = await latestRemote(now);
  const [remote, preview] = await Promise.all([readRemoteState(), readTvScreen(now)]);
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
  };
}

export { canToggleGuestControl, parseTvScreenReport };

/** Ist dieses Handy gerade mit dem TV verbunden? Auch der reine QR-Gast. */
export async function remoteConnected(
  identity: RemoteIdentity,
  now: number = Date.now(),
): Promise<boolean> {
  const guestControl = await readGuestControl();
  const remote = await currentRemote(now);
  return remoteUsable(remote, identity, guestControl, now);
}

// --- Aufgabenliste für die Fernbedienung ------------------------------------

export type RemoteTaskPageOutcome =
  | { ok: true; page: RemoteTaskPage }
  | { ok: false; status: number; error: string };

/**
 * Alle Aufgaben für das Handy: Suche, Filter (Person, Raum), Umfang und
 * Seitenweise. Dieselbe Quelle und dieselben Regeln wie am TV.
 */
export async function readRemoteTaskPage(
  identity: RemoteIdentity,
  query: RemoteTaskQuery = {},
): Promise<RemoteTaskPageOutcome> {
  const guestControl = await readGuestControl();
  const access = remoteAccess(identity.role, guestControl);
  if (access !== "resident" && access !== "guest-allowed") {
    return {
      ok: false,
      status: 403,
      error: "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.",
    };
  }
  const paired = await remotePaired(identity, guestControl);
  if (!paired) {
    return { ok: false, status: 403, error: "Dieses Handy ist nicht mit dem TV gekoppelt." };
  }
  const snapshot = await loadSnapshot(todayKey());
  const tasks = buildTaskViews(snapshot);
  const people = snapshot.people.map((person) => ({ id: person.id, name: person.name }));
  return { ok: true, page: buildRemoteTaskPage(tasks, people, query) };
}
