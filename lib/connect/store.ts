/**
 * Runden-Codes im Speicher – wie die Spiel- und Activity-Räume: kein
 * Datenbankzugriff, ein Prozess, zwei Stunden Leben. Ein Code gehört genau
 * einer laufenden Runde; Bindungen (Handys) hängen an dieser Runde, bis sie
 * endet oder das Handy sich trennt.
 */
import { randomBytes, randomInt } from "node:crypto";
import {
  CONNECT_CODE_LENGTH,
  CONNECT_CODE_TTL_MS,
  isConnectCode,
  type ConnectContext,
  type ConnectKind,
  type ConnectRole,
} from "./code";
import { loadJson, scheduleJson, saveJson } from "@/lib/runtime/persist";

const globalForConnect = globalThis as unknown as {
  hbConnectSessions?: Map<string, ConnectSession>;
  hbConnectCodeToSession?: Map<string, string>;
  hbConnectKeyToSession?: Map<string, string>;
  hbConnectBindings?: Map<string, ConnectBinding>;
  hbConnectEndedCodes?: Map<string, { sessionId: string; endedAt: number; reason: string }>;
  hbConnectLastCodeByKey?: Map<string, string>;
  hbConnectRecentCodes?: string[];
};

export interface ConnectBinding {
  token: string;
  /** Öffentliche Geräte-Kennung für den TV – nicht das Token. */
  id?: string;
  /** Kennung des Handys/Tabs, damit zwei Geräte im selben Profil getrennt bleiben. */
  deviceId?: string | null;
  sessionId: string;
  identityKey: string;
  viewerRole: string;
  name: string;
  role: ConnectRole;
  remoteId: string | null;
  createdAt: number;
  releasedAt: number | null;
}

export interface ConnectSession {
  id: string;
  code: string;
  key: string;
  kind: ConnectKind;
  context: ConnectContext;
  title: string;
  roomCode: string | null;
  target: string;
  role: ConnectRole;
  tvId: string;
  createdAt: number;
  expiresAt: number;
  lastSeenAt: number;
  endedAt: number | null;
  endedReason: string | null;
  bindings: Map<string, ConnectBinding>;
}

const sessions = (globalForConnect.hbConnectSessions ??= new Map());
const codeToSession = (globalForConnect.hbConnectCodeToSession ??= new Map());
const keyToSession = (globalForConnect.hbConnectKeyToSession ??= new Map());
const bindings = (globalForConnect.hbConnectBindings ??= new Map());
const endedCodes = (globalForConnect.hbConnectEndedCodes ??= new Map());
const lastCodeByKey = (globalForConnect.hbConnectLastCodeByKey ??= new Map());
const recentCodes = (globalForConnect.hbConnectRecentCodes ??= []);

const STATE_FILE = "connect";
let hydrated = false;

interface SavedConnectState {
  sessions: ConnectSession[];
  bindings: ConnectBinding[];
  endedCodes: Array<[string, { sessionId: string; endedAt: number; reason: string }]>;
  lastCodeByKey: Array<[string, string]>;
  recentCodes: string[];
}

function persistConnect(immediate = false): void {
  const state: SavedConnectState = {
    sessions: [...sessions.values()].map((session) => ({
      ...session,
      bindings: new Map(),
    })),
    bindings: [...bindings.values()],
    endedCodes: [...endedCodes.entries()],
    lastCodeByKey: [...lastCodeByKey.entries()],
    recentCodes: [...recentCodes],
  };
  if (immediate) saveJson(STATE_FILE, state);
  else scheduleJson(STATE_FILE, state);
}

function ensureHydrated(): void {
  if (hydrated) return;
  hydrated = true;
  const saved = loadJson<SavedConnectState>(STATE_FILE);
  if (!saved || !Array.isArray(saved.sessions)) return;
  for (const raw of saved.sessions) {
    if (!raw || typeof raw.id !== "string" || typeof raw.code !== "string") continue;
    const session: ConnectSession = { ...raw, bindings: new Map() };
    sessions.set(session.id, session);
    if (session.endedAt === null) {
      codeToSession.set(session.code, session.id);
      keyToSession.set(session.key, session.id);
    } else if (session.endedReason) {
      endedCodes.set(session.code, {
        sessionId: session.id,
        endedAt: session.endedAt,
        reason: session.endedReason,
      });
    }
  }
  for (const binding of saved.bindings ?? []) {
    if (!binding || typeof binding.token !== "string") continue;
    bindings.set(binding.token, binding);
    if (binding.releasedAt === null) {
      sessions.get(binding.sessionId)?.bindings.set(binding.token, binding);
    }
  }
  for (const [code, entry] of saved.endedCodes ?? []) endedCodes.set(code, entry);
  for (const [key, code] of saved.lastCodeByKey ?? []) lastCodeByKey.set(key, code);
  for (const code of saved.recentCodes ?? []) recentCodes.push(code);
}

function randomSessionId(): string {
  return randomBytes(12).toString("base64url");
}

function freshCode(key: string): string {
  const avoid = new Set<string>([
    ...codeToSession.keys(),
    ...recentCodes,
    ...(lastCodeByKey.get(key) ? [lastCodeByKey.get(key) as string] : []),
  ]);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const code = String(randomInt(0, 10 ** CONNECT_CODE_LENGTH)).padStart(
      CONNECT_CODE_LENGTH,
      "0",
    );
    if (isConnectCode(code) && !avoid.has(code)) return code;
  }
  // Sehr unwahrscheinlich: der Reihe nach die nächste freie Zahl suchen.
  for (let value = 0; value < 10 ** CONNECT_CODE_LENGTH; value += 1) {
    const code = String(value).padStart(CONNECT_CODE_LENGTH, "0");
    if (!avoid.has(code)) return code;
  }
  return String(randomInt(0, 10 ** CONNECT_CODE_LENGTH)).padStart(CONNECT_CODE_LENGTH, "0");
}

function rememberRecent(code: string): void {
  recentCodes.push(code);
  while (recentCodes.length > 24) recentCodes.shift();
}

/** Beendet eine Runde: der Code verfällt, die Bindungen werden gelöst. */
export function endSession(session: ConnectSession, reason: string, now: number = Date.now()): void {
  ensureHydrated();
  if (session.endedAt !== null) return;
  session.endedAt = now;
  session.endedReason = reason;
  if (codeToSession.get(session.code) === session.id) codeToSession.delete(session.code);
  if (keyToSession.get(session.key) === session.id) keyToSession.delete(session.key);
  endedCodes.set(session.code, { sessionId: session.id, endedAt: now, reason });
  while (endedCodes.size > 400) {
    const oldest = endedCodes.keys().next().value;
    if (oldest === undefined) break;
    endedCodes.delete(oldest);
  }
  for (const binding of session.bindings.values()) {
    // Die Bindung bleibt als beendet auffindbar, damit auch das zweite Handy
    // beim nächsten Abruf "beendet" statt "keine Bindung" erfährt.
    binding.releasedAt = binding.releasedAt ?? now;
  }
  session.bindings.clear();
  persistConnect(true);
}

export interface IssueSessionInput {
  key: string;
  kind: ConnectKind;
  context: ConnectContext;
  title: string;
  roomCode?: string | null;
  target: string;
  role: ConnectRole;
  tvId: string;
  /** Fester Vier-Ziffern-Code (die Lobby vergibt ihn), sonst ein frischer. */
  code?: string;
  ttlMs?: number;
  now?: number;
}

/**
 * Gibt es für diese Runde schon einen gültigen Code, wird derselbe
 * zurückgegeben. Sonst entsteht ein frischer Code; ein alter Code derselben
 * Runde verfällt sofort.
 */
export function issueSession(input: IssueSessionInput): ConnectSession {
  ensureHydrated();
  const now = input.now ?? Date.now();
  const ttlMs = input.ttlMs ?? CONNECT_CODE_TTL_MS;
  const existingId = keyToSession.get(input.key);
  const existing = existingId ? sessions.get(existingId) : undefined;
  if (existing && existing.endedAt === null && existing.expiresAt > now) {
    existing.context = input.context;
    existing.title = input.title;
    existing.target = input.target;
    existing.role = input.role;
    existing.roomCode = input.roomCode ?? null;
    existing.tvId = input.tvId;
    existing.lastSeenAt = now;
    existing.expiresAt = Math.max(existing.expiresAt, now + ttlMs);
    return existing;
  }
  if (existing && existing.endedAt === null) {
    endSession(existing, "expired", now);
  }
  const fixed = input.code && isConnectCode(input.code) ? input.code : null;
  const fixedBusy =
    fixed !== null && (codeToSession.has(fixed) || (lastCodeByKey.get(input.key) === fixed && endedCodes.has(fixed)));
  // Fester Wunschcode: frei oder aus derselben beendeten Runde – sonst frisch.
  const code = fixed && !fixedBusy ? fixed : freshCode(input.key);
  const session: ConnectSession = {
    id: randomSessionId(),
    code,
    key: input.key,
    kind: input.kind,
    context: input.context,
    title: input.title,
    roomCode: input.roomCode ?? null,
    target: input.target,
    role: input.role,
    tvId: input.tvId,
    createdAt: now,
    expiresAt: now + ttlMs,
    lastSeenAt: now,
    endedAt: null,
    endedReason: null,
    bindings: new Map(),
  };
  sessions.set(session.id, session);
  codeToSession.set(code, session.id);
  keyToSession.set(input.key, session.id);
  endedCodes.delete(code);
  lastCodeByKey.set(input.key, code);
  rememberRecent(code);
  persistConnect(true);
  return session;
}

export function getSession(id: string): ConnectSession | null {
  ensureHydrated();
  return sessions.get(id) ?? null;
}

export function getSessionByKey(key: string): ConnectSession | null {
  ensureHydrated();
  const id = keyToSession.get(key);
  return id ? (sessions.get(id) ?? null) : null;
}

export function getSessionByCode(rawCode: string): ConnectSession | null {
  ensureHydrated();
  const code = String(rawCode ?? "").replace(/\D/g, "").slice(0, CONNECT_CODE_LENGTH);
  const id = codeToSession.get(code);
  return id ? (sessions.get(id) ?? null) : null;
}

/** War dieser Code schon einmal gültig und ist verfallen? */
export function endedCodeInfo(code: string): { endedAt: number; reason: string } | null {
  ensureHydrated();
  const entry = endedCodes.get(code);
  if (!entry) return null;
  if (Date.now() - entry.endedAt > 12 * 60 * 60 * 1000) {
    endedCodes.delete(code);
    return null;
  }
  return { endedAt: entry.endedAt, reason: entry.reason };
}

export function touchSession(session: ConnectSession, now: number = Date.now(), ttlMs?: number): void {
  ensureHydrated();
  if (session.endedAt !== null) return;
  session.lastSeenAt = now;
  if (ttlMs !== undefined) session.expiresAt = Math.max(session.expiresAt, now + ttlMs);
  persistConnect();
}

export function bindSession(
  session: ConnectSession,
  identity: { identityKey: string; viewerRole: string; name: string },
  options: {
    remoteId?: string | null;
    now?: number;
    role?: ConnectRole;
    deviceId?: string | null;
    replaceToken?: string | null;
  } = {},
): ConnectBinding {
  ensureHydrated();
  const now = options.now ?? Date.now();
  // Dasselbe Handy (Tab) bindet sich neu: nur seine eigene alte Bindung fällt
  // weg. Andere Handys derselben Person oder desselben Browserprofils bleiben.
  const replace = options.replaceToken ? session.bindings.get(options.replaceToken) : undefined;
  if (replace && replace.identityKey === identity.identityKey) {
    session.bindings.delete(replace.token);
    bindings.delete(replace.token);
  } else if (options.deviceId) {
    for (const [token, binding] of session.bindings) {
      if (binding.identityKey === identity.identityKey && binding.deviceId === options.deviceId) {
        session.bindings.delete(token);
        bindings.delete(token);
      }
    }
  }
  const token = randomBytes(24).toString("base64url");
  const binding: ConnectBinding = {
    token,
    id: randomBytes(6).toString("base64url"),
    deviceId: options.deviceId ?? null,
    sessionId: session.id,
    identityKey: identity.identityKey,
    viewerRole: identity.viewerRole,
    name: identity.name,
    role: options.role ?? session.role,
    remoteId: options.remoteId ?? null,
    createdAt: now,
    releasedAt: null,
  };
  session.bindings.set(token, binding);
  bindings.set(token, binding);
  persistConnect(true);
  return binding;
}

/** Öffentliche Kennung eines Geräts für den TV (auch für alte Einträge ohne id). */
export function bindingDeviceId(binding: ConnectBinding): string {
  return binding.id ?? `${binding.identityKey}:${binding.createdAt}`;
}

/** Name am TV ändern – die Bindung trägt den Namen weiter. */
export function renameBinding(token: string, name: string): ConnectBinding | null {
  ensureHydrated();
  const binding = bindings.get(token);
  if (!binding || binding.releasedAt !== null) return null;
  binding.name = name;
  persistConnect(true);
  return binding;
}

/** Recht eines Geräts umschalten (nur Rollen, die zur Lobby passen). */
export function setBindingRole(token: string, role: ConnectRole): ConnectBinding | null {
  ensureHydrated();
  const binding = bindings.get(token);
  if (!binding || binding.releasedAt !== null) return null;
  binding.role = role;
  persistConnect(true);
  return binding;
}

export function getBinding(token: string): ConnectBinding | null {
  ensureHydrated();
  const binding = bindings.get(token);
  if (!binding) return null;
  if (binding.releasedAt !== null) return null;
  return binding;
}

/** Auch eine bereits gelöste Bindung – für die Antwort "Runde beendet". */
export function getBindingRecord(token: string): ConnectBinding | null {
  ensureHydrated();
  return bindings.get(token) ?? null;
}

export function activeBindingCount(session: ConnectSession): number {
  let count = 0;
  for (const binding of session.bindings.values()) {
    if (binding.releasedAt === null) count += 1;
  }
  return count;
}

/**
 * Löst eine Bindung von Hand. Bei der Fernbedienung endet die Runde, wenn
 * kein Handy mehr verbunden ist; die nächste Runde bekommt einen neuen Code.
 */
export function releaseBinding(
  token: string,
  now: number = Date.now(),
): { binding: ConnectBinding; sessionEnded: boolean } | null {
  ensureHydrated();
  const binding = bindings.get(token);
  if (!binding) return null;
  const session = sessions.get(binding.sessionId) ?? null;
  binding.releasedAt = now;
  // Der Eintrag bleibt als „gelöst“ auffindbar, damit das getrennte Handy
  // beim nächsten Abruf erfährt, dass es nicht mehr verbunden ist.
  session?.bindings.delete(token);
  let sessionEnded = false;
  if (session && session.endedAt === null && session.kind === "remote") {
    if (activeBindingCount(session) === 0) {
      endSession(session, "released", now);
      sessionEnded = true;
    }
  }
  persistConnect(true);
  return { binding, sessionEnded };
}

export function sessionBindings(session: ConnectSession): ConnectBinding[] {
  return [...session.bindings.values()];
}

/** Alle Bindungen einer Runde – für die Geräteliste am TV. */
export function listSessionBindings(sessionId: string): ConnectBinding[] {
  ensureHydrated();
  const out: ConnectBinding[] = [];
  for (const binding of bindings.values()) {
    if (binding.sessionId === sessionId && binding.releasedAt === null) out.push(binding);
  }
  return out;
}

/** So lange darf ein Handy nach „Lobby schließen“ einer neuen Partie folgen. */
export const CONNECT_CARRY_ENDED_MS = 10 * 60_000;

export interface CarryBinding {
  token: string;
  identityKey: string;
  viewerRole: string;
  name: string;
  role: ConnectRole;
  deviceId: string | null;
}

/**
 * Handys, die an einer Activity-Lobby dieses Fernsehers hingen (auch eine
 * gerade per „Lobby schließen“ beendete), damit sie bei „Neue Partie“ sofort
 * verbunden bleiben. Vom Nutzer selbst getrennte Bindungen bleiben draußen.
 */
export function activityCarryBindings(tvId: string, now: number = Date.now()): CarryBinding[] {
  ensureHydrated();
  const out: CarryBinding[] = [];
  for (const binding of bindings.values()) {
    const session = sessions.get(binding.sessionId);
    if (!session || session.kind !== "activity" || session.tvId !== tvId) continue;
    const aktiv = binding.releasedAt === null && session.endedAt === null && session.expiresAt > now;
    const beendet =
      binding.releasedAt !== null &&
      session.endedAt !== null &&
      binding.releasedAt === session.endedAt &&
      session.endedReason === "ended" &&
      now - session.endedAt <= CONNECT_CARRY_ENDED_MS;
    if (!aktiv && !beendet) continue;
    out.push({
      token: binding.token,
      identityKey: binding.identityKey,
      viewerRole: binding.viewerRole,
      name: binding.name,
      role: binding.role,
      deviceId: binding.deviceId ?? null,
    });
  }
  return out;
}

/** Ein gemerktes Handy an eine neue Runde hängen – sein Token bleibt gültig. */
export function attachBindingToSession(token: string, sessionId: string, now: number = Date.now()): boolean {
  ensureHydrated();
  const binding = bindings.get(token);
  const session = sessions.get(sessionId);
  if (!binding || !session || session.endedAt !== null) return false;
  binding.sessionId = sessionId;
  binding.releasedAt = null;
  binding.createdAt = now;
  session.bindings.set(token, binding);
  bindings.set(token, binding);
  persistConnect(true);
  return true;
}

/** Ein frischer Vier-Ziffern-Code, der nirgends gleichzeitig gilt. */
export function allocateConnectCode(): string {
  ensureHydrated();
  cleanupSessions();
  return freshCode("lobby");
}

/** Alte, längst beendete Sitzungen aus dem Speicher räumen. */
export function cleanupSessions(now: number = Date.now()): void {
  ensureHydrated();
  let changed = false;
  for (const [id, session] of sessions) {
    const endedLongAgo = session.endedAt !== null && now - session.endedAt > 60 * 60 * 1000;
    const expiredLongAgo = session.expiresAt + 60 * 60 * 1000 < now;
    if (endedLongAgo || expiredLongAgo) {
      for (const binding of session.bindings.values()) bindings.delete(binding.token);
      sessions.delete(id);
      changed = true;
    }
  }
  if (changed) persistConnect();
}

/** Nur für Prüfungen: alle Spuren einer Sitzung entfernen. */
export function resetConnectStoreForTests(): void {
  for (const prompt of [sessions, codeToSession, keyToSession, bindings, endedCodes, lastCodeByKey]) {
    prompt.clear();
  }
  recentCodes.length = 0;
  hydrated = true;
}
