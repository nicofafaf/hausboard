/**
 * Kurzlebiger Riss-Stand für Handy und TV. Liegt im Speicher, wie die
 * Spielräume: verschwindet mit dem Prozess oder nach 30 Minuten Ruhe.
 *
 * Das Handy schreibt, der TV liest. Beide sehen dieselbe Zahl.
 */
import type { PackTier } from "./tiers";

export type PackPhase = "zu" | "riss" | "offen";

export interface PackSessionCard {
  recipeId: string;
  name: string;
  stage: string;
  tier: PackTier;
  isNew: boolean;
  duplicate: boolean;
}

export interface PackSessionState {
  code: string;
  tier: PackTier;
  serial: string;
  phase: PackPhase;
  progress: number;
  notches: number;
  cards: PackSessionCard[];
  createdAt: number;
  updatedAt: number;
}

const TTL_MS = 30 * 60 * 1000;

type Store = {
  sessions?: Map<string, PackSessionState>;
  listeners?: Map<string, Set<() => void>>;
};

const globalForPacks = globalThis as unknown as Store;
const sessions = (globalForPacks.sessions ??= new Map<string, PackSessionState>());
const listeners = (globalForPacks.listeners ??= new Map<string, Set<() => void>>());

function publish(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ein toter Strom darf die anderen nicht blockieren.
    }
  }
}

function fresh(state: PackSessionState): boolean {
  return Date.now() - state.updatedAt < TTL_MS;
}

function randomCode(): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const current = sessions.get(code);
    if (!current || !fresh(current)) return code;
  }
  return String(Date.now() % 9000 + 1000);
}

export function createPackSession(input: {
  tier: PackTier;
  serial: string;
  cards?: PackSessionCard[];
}): PackSessionState {
  for (const [code, state] of sessions) {
    if (!fresh(state)) {
      sessions.delete(code);
      listeners.delete(code);
    }
  }
  const now = Date.now();
  const state: PackSessionState = {
    code: randomCode(),
    tier: input.tier,
    serial: input.serial,
    phase: "zu",
    progress: 0,
    notches: 0,
    cards: input.cards ?? [],
    createdAt: now,
    updatedAt: now,
  };
  sessions.set(state.code, state);
  return state;
}

export function getPackSession(code: string): PackSessionState | null {
  const state = sessions.get(code);
  if (!state) return null;
  if (!fresh(state)) {
    sessions.delete(code);
    listeners.delete(code);
    return null;
  }
  return state;
}

export function updatePackSession(
  code: string,
  patch: Partial<Pick<PackSessionState, "phase" | "progress" | "notches" | "cards" | "tier" | "serial">>,
): PackSessionState | null {
  const state = sessions.get(code);
  if (!state) return null;
  if (!fresh(state)) {
    sessions.delete(code);
    return null;
  }
  const next: PackSessionState = {
    ...state,
    phase: patch.phase ?? state.phase,
    progress: Math.max(0, Math.min(1, patch.progress ?? state.progress)),
    notches: patch.notches ?? state.notches,
    cards: patch.cards ?? state.cards,
    tier: patch.tier ?? state.tier,
    serial: patch.serial ?? state.serial,
    updatedAt: Date.now(),
  };
  sessions.set(code, next);
  publish(code);
  return next;
}

export function subscribePackSession(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
