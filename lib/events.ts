/**
 * In-Memory-Ereignisbus für SSE. Gilt pro Server-Instanz – für ein Skelett mit
 * einem Dev-Server genau richtig; beim Mehr-Instanz-Betrieb später ersetzen.
 */
type Listener = () => void;

const globalForEvents = globalThis as unknown as { hausboardListeners?: Set<Listener> };
const listeners = (globalForEvents.hausboardListeners ??= new Set<Listener>());

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishChange(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}
