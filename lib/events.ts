/**
 * In-Memory-Ereignisbus für SSE. Gilt pro Server-Instanz – für ein Skelett mit
 * einem Dev-Server genau richtig; beim Mehr-Instanz-Betrieb später ersetzen.
 * Runde 55: Eine Änderung darf eine kurze Haus-Reaktion mitbringen (erledigt
 * oder angelegt); alle anderen Aufrufer melden wie bisher nur "change".
 */
import type { HausReaktionMeldung } from "./haus3d/reaktion";

type Listener = (reaktion?: HausReaktionMeldung) => void;

const globalForEvents = globalThis as unknown as { hausboardListeners?: Set<Listener> };
const listeners = (globalForEvents.hausboardListeners ??= new Set<Listener>());

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishChange(reaktion?: HausReaktionMeldung): void {
  for (const listener of listeners) {
    try {
      listener(reaktion);
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}

/**
 * Zweiter Kanal nur für die TV-Bühne: ein Signal „der Stand für /api/tv/buehne
 * hat sich geändert“ (Fernbedienung, Bühne, Kopplung, Bildschirmbericht).
 * Der TV lädt daraufhin sofort neu, statt im 150-ms-Takt zu fragen. Der Kanal
 * ist von "change" getrennt, damit andere SSE-Zuhörer nicht unnötig neu laden.
 */
export interface BuehneSignal {
  /** Nur bei Gast-Sperre/Freigabe gesetzt: der neue Stand für die Handys. */
  guestControl?: boolean;
}

type BuehneListener = (signal?: BuehneSignal) => void;

const globalForBuehne = globalThis as unknown as { hausboardBuehneListeners?: Set<BuehneListener> };
const buehneListeners = (globalForBuehne.hausboardBuehneListeners ??= new Set<BuehneListener>());

export function subscribeBuehne(listener: BuehneListener): () => void {
  buehneListeners.add(listener);
  return () => {
    buehneListeners.delete(listener);
  };
}

export function publishBuehne(signal?: BuehneSignal): void {
  for (const listener of buehneListeners) {
    try {
      listener(signal);
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}

/** Nur für Tests und Diagnose: wie viele Zuhörer hängen gerade am Bus. */
export function listenerCounts(): { change: number; buehne: number } {
  return { change: listeners.size, buehne: buehneListeners.size };
}
