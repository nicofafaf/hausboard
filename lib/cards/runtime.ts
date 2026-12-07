/**
 * Karten-Tische im Speicher – wie die Spielräume: ein Tisch verschwindet mit
 * dem Prozess oder nach zwei Stunden ohne Bewegung. Kein Datenbankzugriff,
 * damit Kartengeheimnisse nirgends auf der Platte landen.
 */
import {
  TABLE_TTL_MS,
  createTable,
  joinTable,
} from "./table";
import type { CardTableState } from "./table";

const globalForCards = globalThis as unknown as {
  hbTables?: Map<string, CardTableState>;
  hbTableListeners?: Map<string, Set<() => void>>;
};

const tables = (globalForCards.hbTables ??= new Map<string, CardTableState>());
const listeners = (globalForCards.hbTableListeners ??= new Map<string, Set<() => void>>());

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

function store(state: CardTableState): CardTableState {
  tables.set(state.code, state);
  publish(state.code);
  return state;
}

/** Vier Ziffern, ohne Verwechslung mit laufenden Spielräumen. */
export function tableCode(): string {
  let guard = 0;
  while (guard < 200) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!tables.has(code)) return code;
    guard += 1;
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function getTable(code: string, now: number = Date.now()): CardTableState | null {
  const table = tables.get(code);
  if (!table) return null;
  if (now - table.updatedAt > TABLE_TTL_MS) {
    tables.delete(code);
    return null;
  }
  return table;
}

export function openTable(
  host: { id: string; name: string; avatarSeed?: string | null },
  seed: string = String(Date.now()),
  now: number = Date.now(),
): CardTableState {
  return store(createTable(tableCode(), seed, [host], now));
}

export function addSeat(
  code: string,
  player: { id: string; name: string; avatarSeed?: string | null },
  now: number = Date.now(),
): CardTableState | null {
  const table = getTable(code, now);
  if (!table) return null;
  const joined = joinTable(table, player, now);
  return joined === table ? table : store(joined);
}

export function mutateTable(
  code: string,
  mutate: (state: CardTableState) => CardTableState,
  now: number = Date.now(),
): CardTableState | null {
  const table = getTable(code, now);
  if (!table) return null;
  const next = mutate(table);
  return next === table ? table : store(next);
}

export function subscribeTable(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
