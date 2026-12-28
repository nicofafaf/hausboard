/**
 * SCHWARZMARKT-Laufzeit: ein Raum je Code im Speicher, SSE-Ereignisse, Timer und
 * sofortige atomare Ablage in data/runtime/schwarzmarkt.json. Der Prozess ist die
 * einzige Schreibinstanz; alle Übergänge laufen synchron, damit zwei Anfragen
 * nie verschränkt schreiben.
 */
import { loadJson, saveJson } from "@/lib/runtime/persist";
import {
  addPlayer,
  advance,
  applyAction,
  createRoom,
  getClientView,
  removePlayerBeforeStart,
} from "./engine";
import {
  SM_ROOM_TTL_MS,
  type SmAkteur,
  type SmAktion,
  type SmAktionsErgebnis,
  type SmRaum,
  type SmSicht,
  type SmStatus,
} from "./types";

const STATE_FILE = "schwarzmarkt";

/**
 * Zufall der Engine: im Betrieb Math.random. Für die Abnahme lässt sich über
 * die Server-Umgebung `SCHWARZMARKT_SEED` ein fester Seed setzen, damit Koffer
 * und Umschläge reproduzierbar sind. Der Client kann das nie beeinflussen.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ZUFALL: () => number = (() => {
  const roh = process.env.SCHWARZMARKT_SEED;
  if (!roh) return Math.random;
  const zahl = Number.parseInt(roh, 10);
  return Number.isFinite(zahl) ? mulberry32(zahl) : Math.random;
})();

interface Gespeichert {
  version: 1;
  rooms: SmRaum[];
}

const globalForSchwarzmarkt = globalThis as unknown as {
  hbSchwarzmarktRooms?: Map<string, SmRaum>;
  hbSchwarzmarktListeners?: Map<string, Set<() => void>>;
  hbSchwarzmarktTimers?: Map<string, ReturnType<typeof setTimeout>>;
  hbSchwarzmarktHydrated?: boolean;
};

const rooms = (globalForSchwarzmarkt.hbSchwarzmarktRooms ??= new Map<string, SmRaum>());
const listeners = (globalForSchwarzmarkt.hbSchwarzmarktListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForSchwarzmarkt.hbSchwarzmarktTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

function persist(): void {
  const state: Gespeichert = { version: 1, rooms: [...rooms.values()] };
  saveJson(STATE_FILE, state);
}

function gueltigerRaum(wert: unknown): wert is SmRaum {
  if (!wert || typeof wert !== "object") return false;
  const r = wert as Partial<SmRaum>;
  return (
    r.version === 1 &&
    typeof r.code === "string" &&
    /^\d{4}$/.test(r.code) &&
    typeof r.tvId === "string" &&
    Array.isArray(r.spieler) &&
    Array.isArray(r.letzteEreignisse) &&
    typeof r.revision === "number" &&
    (r.status === "LOBBY" || r.status === "RUNNING" || r.status === "ENDE")
  );
}

function ensureHydrated(): void {
  if (globalForSchwarzmarkt.hbSchwarzmarktHydrated) return;
  globalForSchwarzmarkt.hbSchwarzmarktHydrated = true;
  const gespeichert = loadJson<Gespeichert>(STATE_FILE);
  if (!gespeichert || !Array.isArray(gespeichert.rooms)) return;
  const now = Date.now();
  for (const roh of gespeichert.rooms) {
    if (!gueltigerRaum(roh)) continue;
    if (roh.ablaufAt <= now) continue;
    rooms.set(roh.code, roh);
    schedule(roh);
  }
}

function publish(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}

function clearTimer(code: string): void {
  const timer = timers.get(code);
  if (timer) clearTimeout(timer);
  timers.delete(code);
}

/** Nächster Zeitpunkt, zu dem die Maschine von selbst etwas tun muss. */
function naechsteWeckzeit(room: SmRaum): number | null {
  if (room.status !== "RUNNING" || !room.phase || room.phase === "GAME_OVER") return null;
  return room.phaseEndetAt > 0 ? room.phaseEndetAt + 1 : null;
}

function schedule(room: SmRaum): void {
  clearTimer(room.code);
  const next = naechsteWeckzeit(room);
  if (next === null) return;
  const delay = Math.max(25, next - Date.now());
  const timer = setTimeout(() => {
    const aktuell = rooms.get(room.code);
    if (!aktuell) return;
    const now = Date.now();
    const weiter = advance(aktuell, now, ZUFALL);
    if (weiter !== aktuell) {
      store(mitRevision(weiter, aktuell));
    } else {
      // Nichts passiert (z. B. Rundung): ruhig neu planen, nie 0-ms-Schleife.
      schedule(aktuell);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

/** Jede sichtbare Änderung bekommt eine neue Revision, auch Zeitübergänge. */
function mitRevision(neu: SmRaum, alt: SmRaum): SmRaum {
  if (neu.revision !== alt.revision) return neu;
  const draft = JSON.parse(JSON.stringify(neu)) as SmRaum;
  draft.revision = alt.revision + 1;
  return draft;
}

function store(room: SmRaum): SmRaum {
  rooms.set(room.code, room);
  schedule(room);
  persist();
  publish(room.code);
  return room;
}

function bereinigeAbgelaufene(now: number): void {
  let changed = false;
  for (const [code, room] of [...rooms.entries()]) {
    if (room.ablaufAt <= now) {
      clearTimer(code);
      rooms.delete(code);
      changed = true;
    }
  }
  if (changed) {
    persist();
    for (const code of listeners.keys()) publish(code);
  }
}

export function getSchwarzmarktRoom(code: string, now: number = Date.now()): SmRaum | null {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return null;
  if (room.ablaufAt <= now) {
    clearTimer(code);
    rooms.delete(code);
    persist();
    publish(code);
    return null;
  }
  const next = advance(room, now, ZUFALL);
  if (next !== room) return store(mitRevision(next, room));
  return room;
}

/** Öffnet einen frischen Raum am TV. Ein alter Raum desselben TVs wird geschlossen. */
export function openTvSchwarzmarktRoom(
  tvId: string,
  forcedCode?: string,
  now: number = Date.now(),
): SmRaum {
  ensureHydrated();
  bereinigeAbgelaufene(now);
  for (const [code, room] of [...rooms.entries()]) {
    if (room.tvId === tvId) {
      clearTimer(code);
      rooms.delete(code);
      publish(code);
    }
  }
  let code = forcedCode && /^\d{4}$/.test(forcedCode) && !rooms.has(forcedCode) ? forcedCode : "";
  if (!code) {
    for (let i = 0; i < 200; i += 1) {
      const versuch = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
      if (!rooms.has(versuch)) {
        code = versuch;
        break;
      }
    }
  }
  if (!code) code = "0000";
  const room = createRoom(code, tvId, now);
  rooms.set(code, room);
  persist();
  publish(code);
  return room;
}

/** Schließt einen Raum: Timer aus, Eintrag weg, Code ungültig. */
export function closeSchwarzmarktRoom(code: string): boolean {
  ensureHydrated();
  if (!rooms.has(code)) return false;
  clearTimer(code);
  rooms.delete(code);
  persist();
  publish(code);
  return true;
}

export interface SchwarzmarktBeitrittErgebnis {
  ok: boolean;
  fehler: string | null;
  grund?: "VOLL" | "LAEUFT" | "FEHLT";
  name?: string;
}

export function joinSchwarzmarktPlayer(
  code: string,
  spieler: { id: string; name: string; istGast: boolean },
  now: number = Date.now(),
): SchwarzmarktBeitrittErgebnis {
  const room = getSchwarzmarktRoom(code, now);
  if (!room) return { ok: false, fehler: "Die Runde gibt es nicht mehr.", grund: "FEHLT" };
  const draft = JSON.parse(JSON.stringify(room)) as SmRaum;
  const res = addPlayer(draft, spieler, now);
  if (!res.ok) {
    return { ok: false, fehler: res.fehler, grund: res.grund ?? "LAEUFT", name: res.name };
  }
  store(draft);
  return { ok: true, fehler: null, name: res.name ?? spieler.name };
}

/** In der Lobby verlässt die Person den Raum; während des Spiels bleibt ihr Platz. */
export function leaveSchwarzmarktPlayer(code: string, spielerId: string, now: number = Date.now()): void {
  const room = getSchwarzmarktRoom(code, now);
  if (!room) return;
  const draft = JSON.parse(JSON.stringify(room)) as SmRaum;
  if (!removePlayerBeforeStart(draft, spielerId, now)) return;
  store(draft);
}

export function applySchwarzmarktAction(
  code: string,
  akteur: SmAkteur,
  aktion: SmAktion,
  now: number = Date.now(),
): SmAktionsErgebnis {
  const room = getSchwarzmarktRoom(code, now);
  if (!room) {
    return {
      ok: false,
      code: 404,
      fehler: "Die Runde gibt es nicht mehr.",
      raum: createRoom(code, "", now),
    };
  }
  let basis = room;
  if (akteur.art === "hand") {
    // Jede Hand-Aktion ist ein Lebenszeichen – auch wenn sie abgelehnt wird.
    const vorhanden = room.spieler.find((s) => s.id === akteur.spielerId);
    if (vorhanden) {
      const draft = JSON.parse(JSON.stringify(room)) as SmRaum;
      const dp = draft.spieler.find((s) => s.id === akteur.spielerId);
      if (dp) {
        dp.letzteAktionAm = now;
        dp.verbunden = true;
      }
      basis = draft;
    }
  }
  const res = applyAction(basis, akteur, aktion, now, ZUFALL);
  if (res.raum !== room) store(res.raum);
  const sicht = getSchwarzmarktSicht(code, akteur.art === "tv" ? null : akteur.spielerId, now) ?? undefined;
  return { ...res, sicht };
}

/**
 * Sicht für TV (spielerId = null) oder ein Handy. Jeder Abruf ist ein
 * Lebenszeichen; erst danach läuft die Zeit weiter. Ohne Revisionswechsel,
 * damit SSE und TV-Sicht nicht bei jedem Poll neu zeichnen.
 */
export function getSchwarzmarktSicht(
  code: string,
  spielerId: string | null,
  now: number = Date.now(),
): SmSicht | null {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return null;
  if (room.ablaufAt <= now) {
    clearTimer(code);
    rooms.delete(code);
    persist();
    publish(code);
    return null;
  }
  let warGetrennt = false;
  if (spielerId) {
    const spieler = room.spieler.find((s) => s.id === spielerId);
    if (spieler) {
      spieler.letzteAktionAm = now;
      if (!spieler.verbunden) {
        spieler.verbunden = true;
        warGetrennt = true;
      }
    }
  }
  const next = advance(room, now, ZUFALL);
  if (next !== room) {
    store(mitRevision(next, room));
  } else if (warGetrennt) {
    const draft = JSON.parse(JSON.stringify(room)) as SmRaum;
    draft.revision += 1;
    store(draft);
  }
  const aktuell = rooms.get(code);
  if (!aktuell) return null;
  return getClientView(aktuell, spielerId, now);
}

export function subscribeSchwarzmarkt(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}

export function listSchwarzmarktRooms(): SmRaum[] {
  ensureHydrated();
  return [...rooms.values()];
}

export function schwarzmarktRoomStatus(code: string): SmStatus | null {
  ensureHydrated();
  return rooms.get(code)?.status ?? null;
}

/** Nur für Tests: Speicher, Timer und Listener leeren. */
export function resetSchwarzmarktRuntimeForTests(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  rooms.clear();
  listeners.clear();
  globalForSchwarzmarkt.hbSchwarzmarktHydrated = true;
}

/** Nur für Tests: Raum direkt setzen. */
export function setSchwarzmarktRoomForTests(room: SmRaum): void {
  ensureHydrated();
  rooms.set(room.code, room);
  schedule(room);
}

export { SM_ROOM_TTL_MS };
