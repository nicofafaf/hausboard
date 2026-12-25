/**
 * TV-Fernbedienung: reine Regeln für Kopplung, Rechte, Befehle und Zustand.
 * Ohne Datenbank und ohne Cookie, damit jede Regel einzeln prüfbar bleibt.
 * Die Server-Seite (lib/tv/remoteServer.ts) setzt genau diese Regeln um.
 */
import { isExpired, type Role } from "../access";
import { isStartCard, isTvMirrorPath, startCardStage, type StartCardId } from "./startCards";

/** Die Bereiche, die es am TV wirklich gibt – in der Reihenfolge im Dock. */
export const TV_REMOTE_AREAS = [
  { id: "heute", label: "Heute" },
  { id: "haushalt", label: "Haushalt" },
  { id: "haus", label: "Haus" },
  { id: "haus3d", label: "Haus 3D" },
  { id: "muell", label: "Müll" },
  { id: "essen", label: "Essen" },
  { id: "spiele", label: "Spiele" },
  { id: "zug", label: "Zug" },
  { id: "kisten", label: "Kisten" },
  { id: "chronik", label: "Chronik" },
  { id: "budget", label: "Budget" },
] as const;

export type TvRemoteArea = (typeof TV_REMOTE_AREAS)[number]["id"];

/**
 * Eigene TV-Seiten für Müllkarte und Sonntagsritual. Die Tasten stehen
 * zusätzlich zu den Bereichen in der Fernbedienung; der TV öffnet dazu die
 * eigene Ansicht und meldet sie in der Vorschau.
 */
export const TV_REMOTE_PAGES = [
  { id: "muell", label: "Müllkarte", stage: "tvmuell" },
  { id: "sonntag", label: "Sonntag", stage: "tvsonntag" },
] as const;

export type TvRemotePage = (typeof TV_REMOTE_PAGES)[number]["id"];
export type TvPageStage = (typeof TV_REMOTE_PAGES)[number]["stage"];

export function isRemotePage(value: unknown): value is TvRemotePage {
  return typeof value === "string" && TV_REMOTE_PAGES.some((page) => page.id === value);
}

export function pageLabel(page: TvRemotePage): string {
  return TV_REMOTE_PAGES.find((entry) => entry.id === page)?.label ?? page;
}

export function isRemoteArea(value: unknown): value is TvRemoteArea {
  return typeof value === "string" && TV_REMOTE_AREAS.some((area) => area.id === value);
}

export function areaLabel(area: TvRemoteArea): string {
  return TV_REMOTE_AREAS.find((entry) => entry.id === area)?.label ?? area;
}

/** Wischen am Handy: linker Wisch geht zum nächsten Bereich, rechter zurück. */
export function areaStep(area: TvRemoteArea, dir: "left" | "right"): TvRemoteArea {
  const index = TV_REMOTE_AREAS.findIndex((entry) => entry.id === area);
  const start = index < 0 ? 0 : index;
  const delta = dir === "left" ? 1 : -1;
  const count = TV_REMOTE_AREAS.length;
  return TV_REMOTE_AREAS[(start + delta + count) % count].id;
}

// --- Kopplung ---------------------------------------------------------------

/** 180 Tage, wie die TV-Kopplung selbst. */
export const TV_REMOTE_DAYS = 180;
export const TV_REMOTE_MS = TV_REMOTE_DAYS * 24 * 60 * 60 * 1000;
export const TV_REMOTE_COOKIE = "hausboard_tvremote";
/** Kurzes Kennzeichen: Dieses Gerät zeigt den TV-Inhalt nur als Spiegel am Handy. */
export const TV_MIRROR_COOKIE = "hausboard_tvspiegel";
export const TV_REMOTE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};
export const TV_REMOTE_COOKIE_MAX_AGE = Math.floor(TV_REMOTE_MS / 1000);

/** Der TV zeigt fünf Ziffern – dieselbe Länge wie der Anmelde-Code am Handy. */
export const PAIR_CODE_LENGTH = 5;
export const PAIR_CODE_TTL_MS = 5 * 60 * 1000;

/** Nur Ziffern, höchstens fünf – Leerzeichen und Striche fallen weg. */
export function normalizePairCode(raw: string): string {
  return String(raw ?? "").replace(/\D/g, "").slice(0, PAIR_CODE_LENGTH);
}

export function isPairCode(value: string): boolean {
  return /^\d{5}$/.test(value);
}

export function pairCodeExpiresAt(now: number = Date.now()): number {
  return now + PAIR_CODE_TTL_MS;
}

/** Ein Code zählt nur, wenn er weder benutzt noch abgelaufen ist. */
export function pairCodeValid(
  code: { expiresAt: Date | number; usedAt?: Date | number | null } | null,
  now: number = Date.now(),
): boolean {
  if (!code) return false;
  if (code.usedAt != null) return false;
  return !isExpired(code.expiresAt, now);
}

// --- Rechte -----------------------------------------------------------------

export type RemoteAccess = "resident" | "guest-allowed" | "guest-locked" | "none";

/**
 * Bewohner (ADMIN) dürfen den TV immer steuern. Familie, Freunde und Gäste
 * nur, wenn ein Bewohner die Gaststeuerung ausdrücklich erlaubt. Der TV
 * selbst und Unbekannte nie.
 */
export function remoteAccess(role: Role | string | null | undefined, guestControl: boolean): RemoteAccess {
  if (role === "ADMIN") return "resident";
  if (role === "FAMILY" || role === "FRIEND" || role === "GUEST") {
    return guestControl ? "guest-allowed" : "guest-locked";
  }
  return "none";
}

export function canControlTv(role: Role | string | null | undefined, guestControl: boolean): boolean {
  const access = remoteAccess(role, guestControl);
  return access === "resident" || access === "guest-allowed";
}

/** Nur ein Bewohner schaltet die Gaststeuerung um. */
export function canToggleGuestControl(role: Role | string | null | undefined): boolean {
  return role === "ADMIN";
}

export interface RemoteIdentity {
  personId: string | null;
  name: string;
  role: Role | string;
}

export interface RemoteDevice {
  personId: string | null;
  role: string;
  expiresAt: Date | number;
}

/**
 * Ein gekoppeltes Gerät gehört genau der Person, die es gekoppelt hat (bei
 * reinen Gast-Sitzungen: keiner Person). Abgelaufene Geräte und gesperrte
 * Gäste zählen nicht – die Prüfung läuft bei jeder Aktion neu.
 */
export function remoteUsable(
  remote: RemoteDevice | null,
  identity: RemoteIdentity | null,
  guestControl: boolean,
  now: number = Date.now(),
): boolean {
  if (!remote || !identity) return false;
  if (!canControlTv(identity.role, guestControl)) return false;
  if (isExpired(remote.expiresAt, now)) return false;
  return (remote.personId ?? null) === (identity.personId ?? null);
}

// --- Zustand und Befehle ----------------------------------------------------

export const VOLUME_MIN = 0;
export const VOLUME_MAX = 10;
export const VOLUME_DEFAULT = 6;

/** "areas" = alte Bereichsfernbedienung, "start" = Kartenstart am Handy. */
export type TvRemoteMode = "areas" | "start";

/** Letzte Navigation, die der TV ausführen soll; null = keine. */
export type TvRemoteNav = `open:${StartCardId}` | `goto:${string}` | "start" | "back";

export interface TvRemoteState {
  seq: number;
  /** Bereich der alten Fernbedienung oder eine Karte des TV-Starts. */
  focus: TvRemoteArea | StartCardId;
  mode: TvRemoteMode;
  nav: TvRemoteNav | null;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  taskId: string | null;
  taskTitle: string | null;
  taskMeta: string | null;
}

export function defaultRemoteState(): TvRemoteState {
  return {
    seq: 0,
    focus: "heute",
    mode: "areas",
    nav: null,
    volume: VOLUME_DEFAULT,
    paused: false,
    screenOn: true,
    taskId: null,
    taskTitle: null,
    taskMeta: null,
  };
}

/** Gültiger Fokus: alter Bereich oder Karte des TV-Starts. */
export function isRemoteFocus(value: unknown): value is TvRemoteArea | StartCardId {
  return isRemoteArea(value) || isStartCard(value);
}

export type DpadDirection = "left" | "right" | "up" | "down";

export type TvRemoteCommand =
  | { kind: "dpad"; dir: DpadDirection }
  | { kind: "ok" }
  | { kind: "back" }
  | { kind: "home" }
  | { kind: "start" }
  | { kind: "card"; card: StartCardId }
  | { kind: "open"; card: StartCardId }
  | { kind: "goto"; href: string; card?: StartCardId }
  | { kind: "area"; area: TvRemoteArea }
  | { kind: "page"; page: TvRemotePage }
  | { kind: "pause" }
  | { kind: "volume"; delta: 1 | -1 }
  | { kind: "power" }
  | { kind: "task"; taskId: string; title: string; meta: string };

export const TASK_TITLE_MAX = 120;
export const TASK_META_MAX = 80;

/** Prüft einen Befehl aus dem Handy. Unbekanntes wird abgelehnt, nichts geraten. */
export function parseRemoteCommand(value: unknown): TvRemoteCommand | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  switch (raw.kind) {
    case "dpad": {
      if (raw.dir === "left" || raw.dir === "right" || raw.dir === "up" || raw.dir === "down") {
        return { kind: "dpad", dir: raw.dir };
      }
      return null;
    }
    case "ok":
      return { kind: "ok" };
    case "back":
      return { kind: "back" };
    case "home":
      return { kind: "home" };
    case "start":
      return { kind: "start" };
    case "card":
      return isStartCard(raw.card) ? { kind: "card", card: raw.card } : null;
    case "open":
      return isStartCard(raw.card) ? { kind: "open", card: raw.card } : null;
    case "goto": {
      if (!isTvMirrorPath(raw.href)) return null;
      const card = isStartCard(raw.card) ? raw.card : undefined;
      return card ? { kind: "goto", href: raw.href, card } : { kind: "goto", href: raw.href };
    }
    case "area":
      return isRemoteArea(raw.area) ? { kind: "area", area: raw.area } : null;
    case "page":
      return isRemotePage(raw.page) ? { kind: "page", page: raw.page } : null;
    case "pause":
      return { kind: "pause" };
    case "volume":
      if (raw.delta === 1 || raw.delta === -1) return { kind: "volume", delta: raw.delta };
      return null;
    case "power":
      return { kind: "power" };
    case "task": {
      if (typeof raw.taskId !== "string" || !raw.taskId.trim()) return null;
      if (typeof raw.title !== "string" || !raw.title.trim()) return null;
      const title = raw.title.trim().slice(0, TASK_TITLE_MAX);
      const meta = typeof raw.meta === "string" ? raw.meta.trim().slice(0, TASK_META_MAX) : "";
      return { kind: "task", taskId: raw.taskId.trim().slice(0, 80), title, meta };
    }
    default:
      return null;
  }
}

/** Auswahl im Dock: an den Enden läuft sie um, wie am Fire-TV-Remote. */
export function moveFocus(focus: TvRemoteArea, dir: DpadDirection): TvRemoteArea {
  const index = TV_REMOTE_AREAS.findIndex((area) => area.id === focus);
  const start = index < 0 ? 0 : index;
  const step = dir === "left" || dir === "up" ? -1 : 1;
  const count = TV_REMOTE_AREAS.length;
  return TV_REMOTE_AREAS[(start + step + count) % count].id;
}

export function volumeStep(volume: number, delta: number): number {
  const base = Number.isFinite(volume) ? Math.round(volume) : VOLUME_DEFAULT;
  return Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, base + (delta > 0 ? 1 : -1)));
}

export interface RemoteCommandResult {
  state: TvRemoteState;
  /** Bühne, die der Server zusätzlich in TvStage schreibt; null = keine. */
  stage: TvRemoteArea | TvPageStage | "uebersicht" | null;
}

/**
 * Wendet genau einen Befehl an. Die aktuelle Stufe bleibt unberührt, außer
 * der Befehl öffnet einen Bereich (OK, Home, Bereichstaste).
 */
export function applyRemoteCommand(state: TvRemoteState, command: TvRemoteCommand): RemoteCommandResult {
  const next: TvRemoteState = { ...state, seq: state.seq + 1, nav: null };
  let stage: TvRemoteArea | TvPageStage | "uebersicht" | null = null;

  switch (command.kind) {
    case "dpad": {
      next.mode = "areas";
      next.focus = moveFocus(isRemoteArea(state.focus) ? state.focus : "heute", command.dir);
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "card": {
      // Wischen am Handy: nur der Fokus auf dem Kartenstart wandert.
      next.mode = "start";
      next.focus = command.card;
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "open": {
      // Tippen auf eine Karte: der TV öffnet sie.
      next.mode = "start";
      next.focus = command.card;
      next.nav = `open:${command.card}`;
      stage = startCardStage(command.card);
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "goto": {
      // Kartenaktion (z. B. Kistenstaffel): der TV öffnet die passende Seite.
      next.mode = "start";
      if (command.card) next.focus = command.card;
      next.nav = `goto:${command.href}`;
      stage = command.card ? startCardStage(command.card) : null;
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "start": {
      // „Start“ am Handy: zurück zum Kartenstart am TV.
      next.mode = "start";
      next.focus = "heute";
      next.nav = "start";
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "ok": {
      if (state.mode === "start" && isStartCard(state.focus)) {
        next.nav = `open:${state.focus}`;
      } else {
        stage = isRemoteArea(state.focus) ? state.focus : "heute";
      }
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "back": {
      if (state.mode === "start") {
        // Auf dem Kartenstart führt Zurück zum Start zurück, nicht zu Heute.
        next.nav = "back";
        next.paused = false;
        next.taskId = null;
        next.taskTitle = null;
        next.taskMeta = null;
      } else if (state.taskId !== null) {
        // Zurück schließt die große Aufgabe und lässt den Bereich stehen.
        next.paused = false;
        next.taskId = null;
        next.taskTitle = null;
        next.taskMeta = null;
      } else if (state.paused) {
        // Zurück hebt die Pause auf.
        next.paused = false;
      } else {
        // Ohne offene Fläche führt Zurück zurück zu „Heute“.
        next.focus = "heute";
        stage = "heute";
      }
      break;
    }
    case "home": {
      next.mode = "areas";
      next.focus = "heute";
      stage = "heute";
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "area": {
      next.mode = "areas";
      next.focus = command.area;
      stage = command.area;
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "page": {
      stage = TV_REMOTE_PAGES.find((page) => page.id === command.page)?.stage ?? null;
      next.paused = false;
      next.taskId = null;
      next.taskTitle = null;
      next.taskMeta = null;
      break;
    }
    case "pause": {
      next.paused = !state.paused;
      break;
    }
    case "volume": {
      next.volume = volumeStep(state.volume, command.delta);
      break;
    }
    case "power": {
      next.screenOn = !state.screenOn;
      break;
    }
    case "task": {
      next.taskId = command.taskId;
      next.taskTitle = command.title;
      next.taskMeta = command.meta || null;
      next.paused = false;
      break;
    }
  }

  return { state: next, stage };
}

// --- Was der TV zeigt und wer steuert ----------------------------------------

/** Der TV gilt als erreichbar, wenn er sich in den letzten Sekunden gemeldet hat. */
export const TV_ONLINE_MS = 3500;
/** So lange bleibt „Nico steuert“ am TV stehen. */
export const CONTROLLER_MS = 4000;

export interface TvScreenReport {
  stage: string;
  title: string;
  hint: string;
  volume: number;
  paused: boolean;
  screenOn: boolean;
}

export function parseTvScreenReport(value: unknown): TvScreenReport | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.stage !== "string" || raw.stage.length === 0) return null;
  if (typeof raw.title !== "string" || typeof raw.hint !== "string") return null;
  const volume = typeof raw.volume === "number" && Number.isFinite(raw.volume)
    ? Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, Math.round(raw.volume)))
    : VOLUME_DEFAULT;
  return {
    stage: raw.stage.slice(0, 40),
    title: raw.title.trim().slice(0, 200),
    hint: raw.hint.trim().slice(0, 240),
    volume,
    paused: raw.paused === true,
    screenOn: raw.screenOn !== false,
  };
}

export function tvOnline(lastSeenAt: Date | number | null | undefined, now: number = Date.now()): boolean {
  if (lastSeenAt == null) return false;
  const stamp = lastSeenAt instanceof Date ? lastSeenAt.getTime() : lastSeenAt;
  if (!Number.isFinite(stamp)) return false;
  return now - stamp <= TV_ONLINE_MS && stamp - now <= 2000;
}

export function controllerActive(at: Date | number | null | undefined, now: number = Date.now()): boolean {
  if (at == null) return false;
  const stamp = at instanceof Date ? at.getTime() : at;
  if (!Number.isFinite(stamp)) return false;
  return now - stamp <= CONTROLLER_MS && stamp - now <= 2000;
}

// --- Formen für den Datenaustausch zwischen Handy und Server -----------------

export interface RemoteStateView {
  seq: number;
  focus: TvRemoteArea | StartCardId;
  mode: TvRemoteMode;
  nav: TvRemoteNav | null;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  taskId: string | null;
  taskTitle: string | null;
  taskMeta: string | null;
}

export interface RemotePreview {
  stage: string;
  title: string;
  hint: string;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  online: boolean;
}

export interface RemoteTaskView {
  id: string;
  title: string;
  meta: string;
}

/** Antwort auf das Nachfragen des Handys (GET /api/tv/remote). */
export interface RemotePoll {
  allowed: boolean;
  access: RemoteAccess;
  guestControl: boolean;
  paired: boolean;
  /** Was der TV rund um die Kopplung gerade zeigt (nur für das Handy). */
  tvPair?: "code" | "paired" | "expired" | "no-code";
  state: RemoteStateView | null;
  preview: RemotePreview | null;
  controllerName: string | null;
  /** Darf dieses Handy gerade steuern? Nur das zuletzt gekoppelte schon. */
  canControl?: boolean;
  tasks: RemoteTaskView[];
}

export function stateView(state: TvRemoteState): RemoteStateView {
  return {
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
  };
}
