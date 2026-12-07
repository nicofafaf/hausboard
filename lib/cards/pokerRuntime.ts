/**
 * Poker-Tische im Speicher: ein Abend, ein Prozess. Kein Datenbankzugriff,
 * damit Handkarten nirgends auf der Platte landen.
 */
import { TABLE_TTL_MS } from "./table";
import { createPoker, dealHand } from "./poker";
import type { PokerState } from "./poker";

const globalForPoker = globalThis as unknown as {
  hbPoker?: Map<string, PokerState>;
  hbPokerListeners?: Map<string, Set<() => void>>;
};

const tables = (globalForPoker.hbPoker ??= new Map<string, PokerState>());
const listeners = (globalForPoker.hbPokerListeners ??= new Map<string, Set<() => void>>());

function publish(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ein toter Zuhörer darf die anderen nicht blockieren.
    }
  }
}

function store(state: PokerState): PokerState {
  tables.set(state.code, state);
  publish(state.code);
  return state;
}

function pokerCode(): string {
  for (let guard = 0; guard < 200; guard += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!tables.has(code)) return code;
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function getPoker(code: string, now: number = Date.now()): PokerState | null {
  const table = tables.get(code);
  if (!table) return null;
  if (now - table.updatedAt > TABLE_TTL_MS) {
    tables.delete(code);
    return null;
  }
  return table;
}

export function openPoker(
  host: { id: string; name: string; avatarSeed?: string | null },
  seed: string = String(Date.now()),
  now: number = Date.now(),
): PokerState {
  return store(createPoker(pokerCode(), seed, [host], now));
}

/** Wer dazukommt, behält seinen Stapel; gegeben wird erst, wenn alle da sind. */
export function joinPoker(
  code: string,
  player: { id: string; name: string; avatarSeed?: string | null },
  now: number = Date.now(),
): PokerState | null {
  const table = getPoker(code, now);
  if (!table) return null;
  if (table.players.some((entry) => entry.id === player.id)) return table;
  if (table.phase !== "geben") throw new Error("Es wird schon gespielt.");
  if (table.players.length >= 6) throw new Error("Der Tisch ist voll.");
  return store({
    ...table,
    players: [
      ...table.players,
      {
        id: player.id,
        name: player.name,
        avatarSeed: player.avatarSeed ?? null,
        stack: 500,
        hand: [],
        bet: 0,
        folded: false,
        drew: false,
        acted: false,
        shown: false,
        sittingOut: false,
      },
    ],
    updatedAt: now,
  });
}

export function mutatePoker(
  code: string,
  mutate: (state: PokerState) => PokerState,
  now: number = Date.now(),
): PokerState | null {
  const table = getPoker(code, now);
  if (!table) return null;
  const next = mutate(table);
  if (next === table) return table;
  return store(next);
}

export function dealPoker(code: string, now: number = Date.now()): PokerState | null {
  const table = getPoker(code, now);
  if (!table) return null;
  if (table.phase !== "geben") return table;
  if (table.players.length < 2) throw new Error("Poker braucht mindestens zwei Personen.");
  return store(dealHand(table, now));
}

export function subscribePoker(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
