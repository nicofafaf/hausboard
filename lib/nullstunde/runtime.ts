/**
 * NULLSTUNDE-Laufzeit: ein Raum je Code im Speicher, SSE-Ereignisse, Timer und
 * sofortige atomare Ablage in data/runtime/nullstunde.json. Der Prozess ist die
 * einzige Schreibinstanz; alle Übergänge laufen synchron, damit zwei Anfragen
 * nie verschränkt schreiben.
 */
import { loadJson, saveJson } from "@/lib/runtime/persist";
import { addPlayer, advance, applyAction, createRoom, getClientView, removePlayerBeforeStart } from "./engine";
import {
  NULLSTUNDE_ROOM_TTL_MS,
  NULLSTUNDE_VERBINDUNG_MS,
  type NullstundeAkteur,
  type NullstundeAktion,
  type NullstundeAktionsErgebnis,
  type NullstundeRaum,
  type NullstundeSicht,
  type NullstundeStatus,
} from "./types";

const STATE_FILE = "nullstunde";

interface Gespeichert {
  version: 1;
  rooms: NullstundeRaum[];
}

const globalForNullstunde = globalThis as unknown as {
  hbNullstundeRooms?: Map<string, NullstundeRaum>;
  hbNullstundeListeners?: Map<string, Set<() => void>>;
  hbNullstundeTimers?: Map<string, ReturnType<typeof setTimeout>>;
  hbNullstundeHydrated?: boolean;
};

const rooms = (globalForNullstunde.hbNullstundeRooms ??= new Map<string, NullstundeRaum>());
const listeners = (globalForNullstunde.hbNullstundeListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForNullstunde.hbNullstundeTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

function persist(): void {
  const state: Gespeichert = { version: 1, rooms: [...rooms.values()] };
  saveJson(STATE_FILE, state);
}

function gueltigerRaum(wert: unknown): wert is NullstundeRaum {
  if (!wert || typeof wert !== "object") return false;
  const r = wert as Partial<NullstundeRaum>;
  return (
    r.version === 1 &&
    typeof r.code === "string" &&
    /^\d{4}$/.test(r.code) &&
    typeof r.tvId === "string" &&
    Array.isArray(r.spieler) &&
    Array.isArray(r.aufgedeckt) &&
    typeof r.revision === "number" &&
    (r.status === "LOBBY" || r.status === "RUNNING" || r.status === "ENDE")
  );
}

function ensureHydrated(): void {
  if (globalForNullstunde.hbNullstundeHydrated) return;
  globalForNullstunde.hbNullstundeHydrated = true;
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
function naechsteWeckzeit(room: NullstundeRaum, now: number): number | null {
  if (room.status !== "RUNNING") return null;
  if (room.phase === "DOSSIER_DEAL") return room.phaseEndetAt;
  if (room.phase === "TRESOR_ACTIVE") {
    let next = room.deadlineAt + 1;
    if (room.zugriff) next = Math.min(next, room.zugriff.bis);
    // Stille Spieler: Lebenszeichen + Verbindungsfrist.
    for (const spieler of room.spieler) {
      if (spieler.verbunden) next = Math.min(next, spieler.letzteAktionAm + NULLSTUNDE_VERBINDUNG_MS + 1);
    }
    return next;
  }
  if (room.phase === "LOCKDOWN_VOTE") return room.phaseEndetAt;
  return null;
}

function schedule(room: NullstundeRaum): void {
  clearTimer(room.code);
  const next = naechsteWeckzeit(room, Date.now());
  if (next === null) return;
  const delay = Math.max(25, next - Date.now());
  const timer = setTimeout(() => {
    const aktuell = rooms.get(room.code);
    if (!aktuell) return;
    const now = Date.now();
    const weiter = advance(aktuell, now, Math.random);
    if (weiter !== aktuell) {
      store(mitRevision(weiter, aktuell), true);
    } else {
      // Nichts passiert (z. B. Rundung): ruhig neu planen, nie 0-ms-Schleife.
      schedule(aktuell);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

/** Jede sichtbare Änderung bekommt eine neue Revision, auch Zeitübergänge. */
function mitRevision(neu: NullstundeRaum, alt: NullstundeRaum): NullstundeRaum {
  if (neu.revision !== alt.revision) return neu;
  const draft = JSON.parse(JSON.stringify(neu)) as NullstundeRaum;
  draft.revision = alt.revision + 1;
  return draft;
}

function store(room: NullstundeRaum, immediate = false): NullstundeRaum {
  rooms.set(room.code, room);
  schedule(room);
  if (immediate) persist();
  else persist();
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

export function getNullstundeRoom(code: string, now: number = Date.now()): NullstundeRaum | null {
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
  const next = advance(room, now, Math.random);
  if (next !== room) return store(mitRevision(next, room), true);
  return room;
}

/** Öffnet einen frischen Raum am TV. Ein alter Raum desselben TVs wird geschlossen. */
export function openTvNullstundeRoom(tvId: string, forcedCode?: string, now: number = Date.now()): NullstundeRaum {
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
export function closeNullstundeRoom(code: string): boolean {
  ensureHydrated();
  if (!rooms.has(code)) return false;
  clearTimer(code);
  rooms.delete(code);
  persist();
  publish(code);
  return true;
}

export interface NullstundeBeitrittErgebnis {
  ok: boolean;
  fehler: string | null;
  grund?: "VOLL" | "LAEUFT" | "FEHLT";
  name?: string;
}

export function joinNullstundePlayer(
  code: string,
  spieler: { id: string; name: string; istGast: boolean },
  now: number = Date.now(),
): NullstundeBeitrittErgebnis {
  const room = getNullstundeRoom(code, now);
  if (!room) return { ok: false, fehler: "Die Runde gibt es nicht mehr.", grund: "FEHLT" };
  const draft = JSON.parse(JSON.stringify(room)) as NullstundeRaum;
  const res = addPlayer(draft, spieler, now);
  if (!res.ok) {
    return { ok: false, fehler: res.fehler, grund: res.grund ?? "LAEUFT", name: res.name };
  }
  store(draft, true);
  return { ok: true, fehler: null, name: res.name ?? spieler.name };
}

/** Vor dem Start verlässt die Person die Lobby; danach bleibt ihr Sitz erhalten. */
export function leaveNullstundePlayer(code: string, spielerId: string, now: number = Date.now()): void {
  const room = getNullstundeRoom(code, now);
  if (!room) return;
  const draft = JSON.parse(JSON.stringify(room)) as NullstundeRaum;
  if (!removePlayerBeforeStart(draft, spielerId, now)) return;
  store(draft, true);
}

export function applyNullstundeAction(
  code: string,
  akteur: NullstundeAkteur,
  aktion: NullstundeAktion,
  now: number = Date.now(),
): NullstundeAktionsErgebnis {
  const room = getNullstundeRoom(code, now);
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
      const draft = JSON.parse(JSON.stringify(room)) as NullstundeRaum;
      const dp = draft.spieler.find((s) => s.id === akteur.spielerId);
      if (dp) {
        dp.letzteAktionAm = now;
        dp.verbunden = true;
      }
      basis = draft;
    }
  }
  const res = applyAction(basis, akteur, aktion, now, Math.random);
  if (res.raum !== room) store(res.raum, true);
  const sicht = getNullstundeSicht(code, akteur.art === "tv" ? null : akteur.spielerId, now) ?? undefined;
  return { ...res, sicht };
}

/**
 * Sicht für TV (spielerId = null) oder ein Handy. Jeder Abruf ist ein
 * Lebenszeichen; erst danach läuft die Zeit weiter. Ohne Revisionswechsel,
 * damit SSE und TV-Sicht nicht bei jedem Poll neu zeichnen.
 */
export function getNullstundeSicht(
  code: string,
  spielerId: string | null,
  now: number = Date.now(),
): NullstundeSicht | null {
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
  const next = advance(room, now, Math.random);
  if (next !== room) {
    store(mitRevision(next, room), true);
  } else if (warGetrennt) {
    // Rückkehr eines getrennten Spielers ist eine sichtbare Änderung.
    const draft = JSON.parse(JSON.stringify(room)) as NullstundeRaum;
    draft.revision += 1;
    store(draft, true);
  }
  const aktuell = rooms.get(code);
  if (!aktuell) return null;
  return getClientView(aktuell, spielerId, now);
}

export function subscribeNullstunde(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}

export function listNullstundeRooms(): NullstundeRaum[] {
  ensureHydrated();
  return [...rooms.values()];
}

export function nullstundeRoomStatus(code: string): NullstundeStatus | null {
  ensureHydrated();
  return rooms.get(code)?.status ?? null;
}

/** Nur für Tests: Speicher, Timer und Listener leeren. */
export function resetNullstundeRuntimeForTests(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  rooms.clear();
  listeners.clear();
  globalForNullstunde.hbNullstundeHydrated = true;
}

/** Nur für Tests: Raum direkt setzen. */
export function setNullstundeRoomForTests(room: NullstundeRaum): void {
  ensureHydrated();
  rooms.set(room.code, room);
  schedule(room);
}

export { NULLSTUNDE_ROOM_TTL_MS };
