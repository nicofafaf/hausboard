/**
 * Partien im Speicher: ein Abend, ein Prozess. Kein Datenbankzugriff,
 * damit der Spielstand nirgends auf der Platte landet.
 */
import { autoRollIfDue, createParty, joinParty, startParty } from "./game";
import type { PartyState } from "./game";

export const PARTY_TTL_MS = 2 * 60 * 60 * 1000;

const globalForParty = globalThis as unknown as {
  hbParty?: Map<string, PartyState>;
  hbPartyListeners?: Map<string, Set<() => void>>;
};

const parties = (globalForParty.hbParty ??= new Map<string, PartyState>());
const listeners = (globalForParty.hbPartyListeners ??= new Map<string, Set<() => void>>());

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

function store(state: PartyState): PartyState {
  parties.set(state.code, state);
  publish(state.code);
  return state;
}

function partyCode(): string {
  for (let guard = 0; guard < 200; guard += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!parties.has(code)) return code;
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

/** Liest die Partie und lässt dabei die 45-Sekunden-Uhr des Servers laufen. */
export function getParty(code: string, now: number = Date.now()): PartyState | null {
  const party = parties.get(code);
  if (!party) return null;
  if (now - party.updatedAt > PARTY_TTL_MS) {
    parties.delete(code);
    return null;
  }
  const due = autoRollIfDue(party, now);
  if (due !== party) return store(due);
  return party;
}

export function openParty(
  host: { id: string; name: string; avatarSeed?: string | null },
  seed: string = String(Date.now()),
  now: number = Date.now(),
): PartyState {
  return store(createParty(partyCode(), seed, [host], now));
}

export function joinPartyByCode(
  code: string,
  seat: { id: string; name: string; avatarSeed?: string | null },
  now: number = Date.now(),
): PartyState | null {
  const party = getParty(code, now);
  if (!party) return null;
  if (party.players.some((player) => player.id === seat.id)) return party;
  return store(joinParty(party, seat, now));
}

export function mutateParty(
  code: string,
  mutate: (state: PartyState) => PartyState,
  now: number = Date.now(),
): PartyState | null {
  const party = getParty(code, now);
  if (!party) return null;
  const next = mutate(party);
  if (next === party) return party;
  return store(next);
}

export function startPartyByCode(code: string, now: number = Date.now()): PartyState | null {
  const party = getParty(code, now);
  if (!party) return null;
  if (party.phase !== "lobby") return party;
  return store(startParty(party, now));
}

export function subscribeParty(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
