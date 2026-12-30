"use client";

/**
 * Ein gemeinsamer Abruf für /api/tv/buehne auf jeder TV-Seite.
 *
 * Früher fragte der TV im 150-ms-Takt: rund 60 Abfragen in 10 s, auch wenn
 * niemand etwas tut. Jetzt bekommt der TV ein Signal: Der Server meldet über
 * den vorhandenen SSE-Strom /api/events „buehne“, sobald sich der Stand ändert
 * (Fernbedienung, Bühne, Kopplung, Bildschirmbericht). Dann wird sofort einmal
 * geladen. Solange der SSE-Strom offen ist, bleibt nur ein Sicherheitstakt von
 * 10 s (Signal ist der Hauptweg; jede Änderung kommt sofort). Ohne SSE (kein
 * Netz, EventSource gesperrt) gilt wieder der Takt des schnellsten Abonnenten
 * wie vorher.
 *
 * Härtung: Der Server schickt alle 25 s ein „ping“. Bleibt der Strom 40 s
 * stumm (halbtote Verbindung, z. B. Netz weg ohne Abschied), wird er
 * geschlossen und neu aufgebaut. Nach jedem erneuten Verbinden wird sofort
 * geladen, damit nichts verpasst wird, was während der Trennung passiert ist.
 * Es gibt immer höchstens einen Strom.
 */
export interface TvBuehneAntwort {
  stage?: string;
  paired?: boolean;
  remote?: {
    seq?: number;
    mode?: string;
    focus?: string;
    nav?: string | null;
    controllerName?: string | null;
    controllerAt?: number | null;
    volume?: number;
    paused?: boolean;
    screenOn?: boolean;
    [key: string]: unknown;
  };
}

type Zuhoerer = (data: TvBuehneAntwort) => void;

interface Abo {
  fn: Zuhoerer;
  ms: number;
}

/** Takt, solange der SSE-Strom offen ist: nur ein Sicherheitsnetz. */
export const SICHERHEITS_TAKT_MS = 10_000;
/** So lange darf der Strom stumm bleiben (Server pingt alle 25 s). */
const STROM_STILL_MS = 40_000;
const WACHE_MS = 10_000;

const abos = new Set<Abo>();
let timer: ReturnType<typeof setTimeout> | null = null;
let inflight = false;

let strom: EventSource | null = null;
let stromOffen = false;
let wache: ReturnType<typeof setInterval> | null = null;
let letzteNachricht = 0;
let hatteVerbindung = false;

async function hole() {
  if (inflight || typeof window === "undefined") return;
  if (document.visibilityState !== "visible") return;
  inflight = true;
  try {
    const res = await fetch("/api/tv/buehne", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as TvBuehneAntwort;
    for (const abo of [...abos]) {
      try {
        abo.fn(data);
      } catch {
        // Ein kaputter Zuhörer darf die anderen nicht aufhalten.
      }
    }
  } catch {
    // Kein Netz: der nächste Takt versucht es wieder.
  } finally {
    inflight = false;
  }
}

function plane() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (abos.size === 0) return;
  const schnell = Math.max(40, Math.min(...[...abos].map((abo) => abo.ms)));
  const takt = stromOffen ? Math.max(schnell, SICHERHEITS_TAKT_MS) : schnell;
  timer = setTimeout(() => {
    timer = null;
    void hole().finally(plane);
  }, takt);
}

/** Sofort einmal laden (Signal oder Rückkehr ins sichtbare Fenster). */
function sendeSofort() {
  void hole().finally(plane);
}

function onSichtbar() {
  if (document.visibilityState === "visible" && abos.size > 0) sendeSofort();
}

function stromStart() {
  if (strom || typeof window === "undefined" || typeof EventSource === "undefined") return;
  try {
    strom = new EventSource("/api/events");
  } catch {
    strom = null;
    return;
  }
  strom.onopen = () => {
    const wieder = hatteVerbindung;
    hatteVerbindung = true;
    stromOffen = true;
    letzteNachricht = Date.now();
    if (wieder) sendeSofort();
    else plane();
  };
  strom.onmessage = (event) => {
    letzteNachricht = Date.now();
    try {
      const payload = JSON.parse(event.data) as { type?: string };
      if (payload.type === "buehne") sendeSofort();
    } catch {
      // Heartbeat oder kaputte Nachricht ignorieren.
    }
  };
  strom.onerror = () => {
    // EventSource verbindet sich selbst neu; bis dahin gilt der normale Takt.
    if (stromOffen) {
      stromOffen = false;
      plane();
    }
  };
  if (wache === null) {
    wache = setInterval(() => {
      if (!strom || !stromOffen) return;
      if (Date.now() - letzteNachricht <= STROM_STILL_MS) return;
      // Halbtote Verbindung: schließen, neu aufbauen, sofort nachladen.
      stromStopp();
      if (abos.size > 0) {
        stromStart();
        sendeSofort();
      }
    }, WACHE_MS);
  }
  document.addEventListener("visibilitychange", onSichtbar);
}

function stromStopp() {
  document.removeEventListener("visibilitychange", onSichtbar);
  if (wache !== null) {
    clearInterval(wache);
    wache = null;
  }
  stromOffen = false;
  if (!strom) return;
  strom.close();
  strom = null;
}

/** Meldet einen Zuhörer an; der Rückgabewert meldet ihn wieder ab. */
export function abonniereTvBuehne(fn: Zuhoerer, ms = 300): () => void {
  const abo: Abo = { fn, ms };
  const erster = abos.size === 0;
  abos.add(abo);
  if (erster) {
    stromStart();
    sendeSofort();
  } else {
    plane();
  }
  return () => {
    abos.delete(abo);
    if (abos.size === 0) {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      stromStopp();
    } else {
      plane();
    }
  };
}
