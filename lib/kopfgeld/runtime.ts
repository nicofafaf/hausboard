/**
 * KOPFGELD-Laufzeit: ein Raum je Code im Speicher, SSE-Ereignisse, Timer und
 * sofortige atomare Ablage in data/runtime/kopfgeld.json. Der Prozess ist die
 * einzige Schreibinstanz; alle Übergänge laufen synchron.
 */
import { loadJson, saveJson } from "@/lib/runtime/persist";
import { addPlayer, advance, applyAction, createRoom, removePlayerBeforeStart } from "./engine";
import { getClientView } from "./engine";
import {
  KOPFGELD_ROOM_TTL_MS,
  type AktionsErgebnis,
  type KopfgeldAkteur,
  type KopfgeldAktion,
  type KopfgeldRaum,
  type KopfgeldSicht,
} from "./types";

const STATE_FILE = "kopfgeld";

interface Gespeichert {
  version: 1;
  rooms: KopfgeldRaum[];
}

const globalForKopfgeld = globalThis as unknown as {
  hbKopfgeldRooms?: Map<string, KopfgeldRaum>;
  hbKopfgeldListeners?: Map<string, Set<() => void>>;
  hbKopfgeldTimers?: Map<string, ReturnType<typeof setTimeout>>;
  hbKopfgeldHydrated?: boolean;
};

const rooms = (globalForKopfgeld.hbKopfgeldRooms ??= new Map<string, KopfgeldRaum>());
const listeners = (globalForKopfgeld.hbKopfgeldListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForKopfgeld.hbKopfgeldTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

/**
 * Zufall der Engine: im Betrieb Math.random. Für die Abnahme setzt die
 * Server-Umgebung `KOPFGELD_SEED` einen festen Seed. Jeder neu geöffnete Raum
 * beginnt dann mit derselben Folge (Würfel, Duelle, Felder), damit ein
 * Prüflauf wiederholbar ist. Der Client kann das nie beeinflussen.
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

let geseedet: (() => number) | null = null;

function neuerZufall(): () => number {
  const roh = process.env.KOPFGELD_SEED;
  if (!roh) return Math.random;
  const zahl = Number.parseInt(roh, 10);
  return Number.isFinite(zahl) ? mulberry32(zahl) : Math.random;
}

function zufall(): number {
  if (!geseedet) geseedet = neuerZufall();
  return geseedet();
}

function persist(immediate = false): void {
  const state: Gespeichert = { version: 1, rooms: [...rooms.values()] };
  if (immediate) saveJson(STATE_FILE, state);
  else saveJson(STATE_FILE, state);
}

function gueltigerRaum(wert: unknown): wert is KopfgeldRaum {
  if (!wert || typeof wert !== "object") return false;
  const r = wert as Partial<KopfgeldRaum>;
  return (
    r.version === 1 &&
    typeof r.code === "string" &&
    /^\d{4}$/.test(r.code) &&
    typeof r.tvId === "string" &&
    Array.isArray(r.spieler) &&
    Array.isArray(r.felder) &&
    (r.status === "LOBBY" || r.status === "RUNNING" || r.status === "FINAL")
  );
}

function ensureHydrated(): void {
  if (globalForKopfgeld.hbKopfgeldHydrated) return;
  globalForKopfgeld.hbKopfgeldHydrated = true;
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

function schedule(room: KopfgeldRaum, mindestVerzoegerung = 0): void {
  clearTimer(room.code);
  if (room.status !== "RUNNING") return;
  const delay = Math.max(mindestVerzoegerung, room.phaseEndetAt - Date.now());
  const timer = setTimeout(() => {
    const aktuell = rooms.get(room.code);
    if (!aktuell) return;
    const now = Date.now();
    const next = advance(aktuell, now, zufall);
    if (next !== aktuell) {
      store(next, true);
    } else {
      // Timer kann minimal zu früh feuern (Rundung) oder auf eine Eingabe
      // warten. Dann ruhig neu planen, nie in einer 0-ms-Schleife.
      schedule(aktuell, aktuell.phaseEndetAt > now ? 0 : 150);
      publish(room.code);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

function store(room: KopfgeldRaum, immediate = false): KopfgeldRaum {
  rooms.set(room.code, room);
  schedule(room);
  persist(immediate);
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
  if (changed) persist(true);
}

export function getKopfgeldRoom(code: string, now: number = Date.now()): KopfgeldRaum | null {
  ensureHydrated();
  const room = rooms.get(code);
  if (!room) return null;
  if (room.ablaufAt <= now) {
    clearTimer(code);
    rooms.delete(code);
    persist(true);
    return null;
  }
  const next = advance(room, now, zufall);
  if (next !== room) return store(next, true);
  return room;
}

/** Öffnet einen frischen Raum am TV. Ein alter Raum desselben TVs wird geschlossen. */
export function openTvKopfgeldRoom(tvId: string, forcedCode?: string, now: number = Date.now()): KopfgeldRaum {
  ensureHydrated();
  bereinigeAbgelaufene(now);
  // Ein neuer Raum beginnt mit dem Seed von vorn.
  geseedet = null;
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
  persist(true);
  publish(code);
  return room;
}

/** Schließt einen Raum: Timer aus, Eintrag weg, Code ungültig. */
export function closeKopfgeldRoom(code: string): boolean {
  ensureHydrated();
  if (!rooms.has(code)) return false;
  clearTimer(code);
  rooms.delete(code);
  persist(true);
  publish(code);
  return true;
}

export interface KopfgeldBeitritt {
  ok: boolean;
  fehler: string | null;
  grund?: "VOLL" | "LAEUFT" | "FEHLT";
  name?: string;
}

export function joinKopfgeldPlayer(
  code: string,
  spieler: { id: string; name: string; istGast: boolean },
  now: number = Date.now(),
): KopfgeldBeitritt {
  const room = getKopfgeldRoom(code, now);
  if (!room) return { ok: false, fehler: "Die Runde gibt es nicht mehr.", grund: "FEHLT" };
  const vorhanden = room.spieler.find((s) => s.id === spieler.id);
  if (room.status !== "LOBBY") {
    if (vorhanden) {
      const draft = JSON.parse(JSON.stringify(room)) as KopfgeldRaum;
      const s = draft.spieler.find((p) => p.id === spieler.id)!;
      s.letzteAktionAm = now;
      s.verbunden = true;
      draft.revision += 1;
      draft.updatedAt = now;
      draft.ablaufAt = now + KOPFGELD_ROOM_TTL_MS;
      store(draft, true);
      return { ok: true, fehler: null, name: s.name };
    }
    return { ok: false, fehler: "Die Runde läuft bereits.", grund: "LAEUFT" };
  }
  if (!vorhanden && room.spieler.length >= 6) {
    return { ok: false, fehler: "Die Lobby ist voll.", grund: "VOLL" };
  }
  const draft = JSON.parse(JSON.stringify(room)) as KopfgeldRaum;
  const res = addPlayer(draft, spieler, now);
  if (!res.ok) return { ok: false, fehler: res.fehler, grund: draft.spieler.length >= 6 ? "VOLL" : "LAEUFT" };
  draft.updatedAt = now;
  draft.ablaufAt = now + KOPFGELD_ROOM_TTL_MS;
  store(draft, true);
  const name = draft.spieler.find((s) => s.id === spieler.id)?.name ?? spieler.name;
  return { ok: true, fehler: null, name };
}

/** Vor dem Start verlässt die Person die Lobby; danach bleibt ihr Sitz erhalten. */
export function leaveKopfgeldPlayer(code: string, spielerId: string, now: number = Date.now()): void {
  const room = getKopfgeldRoom(code, now);
  if (!room) return;
  const draft = JSON.parse(JSON.stringify(room)) as KopfgeldRaum;
  if (!removePlayerBeforeStart(draft, spielerId, now)) return;
  draft.updatedAt = now;
  draft.ablaufAt = now + KOPFGELD_ROOM_TTL_MS;
  store(draft, true);
}

export function applyKopfgeldAction(
  code: string,
  akteur: KopfgeldAkteur,
  aktion: KopfgeldAktion,
  now: number = Date.now(),
): AktionsErgebnis {
  const room = getKopfgeldRoom(code, now);
  if (!room) {
    return { ok: false, code: 404, fehler: "Die Runde gibt es nicht mehr.", raum: createRoom(code, "", now) };
  }
  const res = applyAction(room, akteur, aktion, now, zufall);
  if (res.raum.revision !== room.revision) {
    store(res.raum, true);
    return { ...res, sicht: getKopfgeldSicht(code, akteur.art === "tv" ? null : akteur.spielerId, now) ?? res.sicht };
  }
  return { ...res, raum: room, sicht: getKopfgeldSicht(code, akteur.art === "tv" ? null : akteur.spielerId, now) ?? res.sicht };
}

export function getKopfgeldSicht(
  code: string,
  spielerId: string | null,
  now: number = Date.now(),
): KopfgeldSicht | null {
  const room = getKopfgeldRoom(code, now);
  if (!room) return null;
  if (spielerId) {
    // Lebenszeichen: Jeder Abruf der Handsicht hält den Sitz verbunden, auch
    // wenn gerade keine Aktion ansteht. Ohne Revisionswechsel, damit SSE und
    // TV-Sicht nicht bei jedem Poll neu zeichnen.
    const s = room.spieler.find((p) => p.id === spielerId);
    if (s && s.verbunden) s.letzteAktionAm = now;
  }
  return getClientView(room, spielerId, now);
}

export function subscribeKopfgeld(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}

/** Nur für Tests: Speicher, Timer und Listener leeren. */
export function resetKopfgeldRuntimeForTests(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  rooms.clear();
  listeners.clear();
  geseedet = null;
  globalForKopfgeld.hbKopfgeldHydrated = true;
}

/** Nur für Tests: Raum direkt setzen. */
export function setKopfgeldRoomForTests(room: KopfgeldRaum): void {
  ensureHydrated();
  rooms.set(room.code, room);
  schedule(room);
}

export function listKopfgeldRooms(): KopfgeldRaum[] {
  ensureHydrated();
  return [...rooms.values()];
}
