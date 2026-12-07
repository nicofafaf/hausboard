/**
 * Schwimmen-Tische im Speicher: ein Abend, ein Prozess. Kein Datenbankzugriff,
 * damit Handkarten nirgends auf der Platte landen.
 */
import { TABLE_TTL_MS } from "./table";
import { createSchwimmen, dealRound } from "./schwimmen";
import type { SchwimmenState } from "./schwimmen";

const globalForSchwimmen = globalThis as unknown as {
  hbSchwimmen?: Map<string, SchwimmenState>;
  hbSchwimmenListeners?: Map<string, Set<() => void>>;
};

const tables = (globalForSchwimmen.hbSchwimmen ??= new Map<string, SchwimmenState>());
const listeners = (globalForSchwimmen.hbSchwimmenListeners ??= new Map<string, Set<() => void>>());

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

function store(state: SchwimmenState): SchwimmenState {
  tables.set(state.code, state);
  publish(state.code);
  return state;
}

export function schwimmenCode(): string {
  for (let guard = 0; guard < 200; guard += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!tables.has(code)) return code;
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function getSchwimmen(code: string, now: number = Date.now()): SchwimmenState | null {
  const table = tables.get(code);
  if (!table) return null;
  if (now - table.updatedAt > TABLE_TTL_MS) {
    tables.delete(code);
    return null;
  }
  return table;
}

export function openSchwimmen(
  host: { id: string; name: string; avatarSeed?: string | null },
  seed: string = String(Date.now()),
  now: number = Date.now(),
): SchwimmenState {
  return store(createSchwimmen(schwimmenCode(), seed, [host], now));
}

/** Wer dazukommt, sitzt mit; gegeben wird erst, wenn alle da sind. */
export function joinSchwimmen(
  code: string,
  player: { id: string; name: string; avatarSeed?: string | null },
  now: number = Date.now(),
): SchwimmenState | null {
  const table = getSchwimmen(code, now);
  if (!table) return null;
  if (table.players.some((entry) => entry.id === player.id)) return table;
  if (table.dealt) throw new Error("Es wird schon gespielt.");
  if (table.players.length >= 4) throw new Error("Der Tisch ist voll.");
  return store({
    ...table,
    players: [
      ...table.players,
      {
        id: player.id,
        name: player.name,
        hand: [],
        strokes: 0,
        avatarSeed: player.avatarSeed ?? null,
      },
    ],
    updatedAt: now,
  });
}

export function mutateSchwimmen(
  code: string,
  mutate: (state: SchwimmenState) => SchwimmenState,
  now: number = Date.now(),
): SchwimmenState | null {
  const table = getSchwimmen(code, now);
  if (!table) return null;
  const next = mutate(table);
  if (next === table) return table;
  // Eine Runde ohne Deal startet mit dem Geben.
  return store(next);
}

export function dealSchwimmen(code: string, now: number = Date.now()): SchwimmenState | null {
  const table = getSchwimmen(code, now);
  if (!table) return null;
  if (table.dealt) return table;
  if (table.players.length < 2) throw new Error("Schwimmen braucht mindestens zwei Personen.");
  return store(dealRound(table, now));
}

export function subscribeSchwimmen(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
