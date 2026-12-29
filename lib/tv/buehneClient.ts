"use client";

/**
 * Ein gemeinsamer Abruf für /api/tv/buehne auf jeder TV-Seite. Vorher fragten
 * Brücke, Seitenhinweis, Steuerhinweis und Bühne denselben Endpunkt je mit
 * eigenem Takt ab – auf /tv/familieparty waren das mehrere hundert Anfragen
 * pro Aufruf. Jetzt gibt es einen Takt (der schnellste Abonnent bestimmt ihn)
 * und eine Antwort für alle.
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

const abos = new Set<Abo>();
let timer: ReturnType<typeof setTimeout> | null = null;
let inflight = false;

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
  const takt = Math.max(40, Math.min(...[...abos].map((abo) => abo.ms)));
  timer = setTimeout(() => {
    timer = null;
    void hole().finally(plane);
  }, takt);
}

/** Meldet einen Zuhörer an; der Rückgabewert meldet ihn wieder ab. */
export function abonniereTvBuehne(fn: Zuhoerer, ms = 300): () => void {
  const abo: Abo = { fn, ms };
  const erster = abos.size === 0;
  abos.add(abo);
  if (erster) void hole();
  plane();
  return () => {
    abos.delete(abo);
    plane();
  };
}
