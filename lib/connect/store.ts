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
  ttlMs?: number;
  now?: number;
}

/**
 * Gibt es für diese Runde schon einen gültigen Code, wird derselbe
 * zurückgegeben. Sonst entsteht ein frischer Code; ein alter Code derselben
 * Runde verfällt sofort.
 */
export function issueSession(input: IssueSessionInput): ConnectSession {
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
  const code = freshCode(input.key);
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
  return session;
}

export function getSession(id: string): ConnectSession | null {
  return sessions.get(id) ?? null;
}

export function getSessionByKey(key: string): ConnectSession | null {
  const id = keyToSession.get(key);
  return id ? (sessions.get(id) ?? null) : null;
}

export function getSessionByCode(rawCode: string): ConnectSession | null {
  const code = String(rawCode ?? "").replace(/\D/g, "").slice(0, CONNECT_CODE_LENGTH);
  const id = codeToSession.get(code);
  return id ? (sessions.get(id) ?? null) : null;
}

/** War dieser Code schon einmal gültig und ist verfallen? */
export function endedCodeInfo(code: string): { endedAt: number; reason: string } | null {
  const entry = endedCodes.get(code);
  if (!entry) return null;
  if (Date.now() - entry.endedAt > 12 * 60 * 60 * 1000) {
    endedCodes.delete(code);
    return null;
  }
  return { endedAt: entry.endedAt, reason: entry.reason };
}

export function touchSession(session: ConnectSession, now: number = Date.now(), ttlMs?: number): void {
  if (session.endedAt !== null) return;
  session.lastSeenAt = now;
  if (ttlMs !== undefined) session.expiresAt = Math.max(session.expiresAt, now + ttlMs);
}

export function bindSession(
  session: ConnectSession,
  identity: { identityKey: string; viewerRole: string; name: string },
  options: { remoteId?: string | null; now?: number; role?: ConnectRole } = {},
): ConnectBinding {
  const now = options.now ?? Date.now();
  // Dasselbe Handy bindet sich neu: die alte Bindung dieser Person fällt weg.
  for (const [token, binding] of session.bindings) {
    if (binding.identityKey === identity.identityKey) {
      session.bindings.delete(token);
      bindings.delete(token);
    }
  }
  const token = randomBytes(24).toString("base64url");
  const binding: ConnectBinding = {
    token,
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
  return binding;
}

export function getBinding(token: string): ConnectBinding | null {
  const binding = bindings.get(token);
  if (!binding) return null;
  if (binding.releasedAt !== null) return null;
  return binding;
}

/** Auch eine bereits gelöste Bindung – für die Antwort "Runde beendet". */
export function getBindingRecord(token: string): ConnectBinding | null {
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
  const binding = bindings.get(token);
  if (!binding) return null;
  const session = sessions.get(binding.sessionId) ?? null;
  binding.releasedAt = now;
  bindings.delete(token);
  session?.bindings.delete(token);
  let sessionEnded = false;
  if (session && session.endedAt === null && session.kind === "remote") {
    if (activeBindingCount(session) === 0) {
      endSession(session, "released", now);
      sessionEnded = true;
    }
  }
  return { binding, sessionEnded };
}

export function sessionBindings(session: ConnectSession): ConnectBinding[] {
  return [...session.bindings.values()];
}

/** Alte, längst beendete Sitzungen aus dem Speicher räumen. */
export function cleanupSessions(now: number = Date.now()): void {
  for (const [id, session] of sessions) {
    const endedLongAgo = session.endedAt !== null && now - session.endedAt > 60 * 60 * 1000;
    const expiredLongAgo = session.expiresAt + 60 * 60 * 1000 < now;
    if (endedLongAgo || expiredLongAgo) {
      for (const binding of session.bindings.values()) bindings.delete(binding.token);
      sessions.delete(id);
    }
  }
}

/** Nur für Prüfungen: alle Spuren einer Sitzung entfernen. */
export function resetConnectStoreForTests(): void {
  for (const prompt of [sessions, codeToSession, keyToSession, bindings, endedCodes, lastCodeByKey]) {
    prompt.clear();
  }
  recentCodes.length = 0;
}
