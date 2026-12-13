/**
 * Runde AM: Ein Ergebnis für alle TVs.
 *
 * Jeder TV fragt einmal je Sekunde. Ohne Cache rechnet der Server je TV neu.
 * Dieser Cache hält ein Ergebnis eine Sekunde lang: alle TVs im selben
 * Zeitfenster bekommen dasselbe Ergebnis und denselben ETag. Nach einer
 * Erledigung wird der Cache sofort geleert, damit der TV nicht später wird.
 *
 * Der Speicher liegt auf globalThis, damit alle Bündel im selben Prozess
 * dieselbe Auswertung sehen.
 */

import type { TvHouseView } from "@/lib/haushalt/tvEvening";

/** Wie lange ein Ergebnis für alle TVs gilt. */
export const LIVE_TTL_MS = 1000;

export type LivePayload<T> = { stamp: string; view: T };

export type LiveRead<T> = {
  payload: LivePayload<T>;
  /** true: das Ergebnis kam aus dem Cache, es gab keine Datenbank-Abfrage. */
  hit: boolean;
};

export type LiveCache<T> = {
  get(load: () => Promise<LivePayload<T>>): Promise<LiveRead<T>>;
  /** Nach einer Änderung: das nächste Lesen rechnet neu. */
  clear(): void;
  /** Zähler seit dem Start: Auswertungen (Datenbank) und Treffer (Cache). */
  stats(): { loads: number; hits: number };
};

export function createLiveCache<T>(options?: {
  ttlMs?: number;
  clock?: () => number;
}): LiveCache<T> {
  const ttlMs = options?.ttlMs ?? LIVE_TTL_MS;
  const clock = options?.clock ?? (() => Date.now());
  let entry: { at: number; payload: LivePayload<T> } | null = null;
  let running: Promise<LivePayload<T>> | null = null;
  let generation = 0;
  let loads = 0;
  let hits = 0;

  return {
    async get(load) {
      const at = clock();
      if (entry && at - entry.at < ttlMs) {
        hits += 1;
        return { payload: entry.payload, hit: true };
      }
      // Zwei TVs gleichzeitig: nur einer rechnet, der andere wartet auf ihn.
      if (running) {
        hits += 1;
        return { payload: await running, hit: true };
      }
      const started = generation;
      loads += 1;
      const pending = load().then((payload) => {
        if (generation === started) entry = { at: clock(), payload };
        return payload;
      });
      running = pending;
      try {
        return { payload: await pending, hit: false };
      } finally {
        if (running === pending) running = null;
      }
    },
    clear() {
      entry = null;
      generation += 1;
    },
    stats() {
      return { loads, hits };
    },
  };
}

type Store = { house?: LiveCache<TvHouseView> };

function store(): Store {
  const holder = globalThis as typeof globalThis & { [key: symbol]: Store | undefined };
  const key = Symbol.for("hb.tvLiveCache");
  if (!holder[key]) holder[key] = {};
  return holder[key] as Store;
}

/** Die gemeinsame Auswertung für die Bühne „Haushalt“. */
export function liveHouseCache(): LiveCache<TvHouseView> {
  const slot = store();
  if (!slot.house) slot.house = createLiveCache<TvHouseView>();
  return slot.house;
}

/** Nach jeder Änderung aufrufen: der nächste TV rechnet sofort neu. */
export function clearLiveCache(): void {
  store().house?.clear();
}

/** Zähler für die Last-Messung. */
export function liveCacheStats(): { loads: number; hits: number } {
  return store().house?.stats() ?? { loads: 0, hits: 0 };
}
