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
