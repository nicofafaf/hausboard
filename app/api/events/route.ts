import { subscribe, subscribeBuehne } from "@/lib/events";

export const dynamic = "force-dynamic";

/**
 * SSE-Stream: meldet jeder Änderung ein "change", damit weitere Bildschirme
 * (Handy, TV) ohne Neuladen denselben Stand anzeigen. Zusätzlich "buehne" als
 * Signal für die TV-Seiten, die /api/tv/buehne beobachten (Fernbedienung, Bühne).
 *
 * Aufräumen: Die Abmeldung vom Ereignisbus läuft genau einmal – beim Abbrechen
 * der Anfrage (request.signal), beim Schließen des Streams (cancel) oder wenn
 * das Schreiben scheitert. So bleibt kein toter Zuhörer und kein Timer hängen,
 * auch wenn ein Client ohne sauberes Schließen verschwindet.
 */
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let zu = false;
  const aufraeumen = () => {
    if (zu) return;
    zu = true;
    unsubscribe?.();
    unsubscribeBuehne?.();
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    request.signal.removeEventListener("abort", aufraeumen);
  };
  let unsubscribe: (() => void) | null = null;
  let unsubscribeBuehne: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        if (zu) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Client ist weg: Zuhörer und Timer sofort abmelden.
          aufraeumen();
        }
      };

      send({ type: "hello", at: Date.now() });
      unsubscribe = subscribe((reaktion) =>
        send({ type: "change", at: Date.now(), ...(reaktion ? { reaction: reaktion } : {}) }),
      );
      unsubscribeBuehne = subscribeBuehne((signal) =>
        send({
          type: "buehne",
          at: Date.now(),
          ...(signal && typeof signal.guestControl === "boolean" ? { guestControl: signal.guestControl } : {}),
        }),
      );
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 25_000);
      if (request.signal.aborted) aufraeumen();
      else request.signal.addEventListener("abort", aufraeumen, { once: true });
    },
    cancel() {
      aufraeumen();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
