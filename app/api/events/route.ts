import { subscribe, subscribeBuehne } from "@/lib/events";

export const dynamic = "force-dynamic";

/**
 * SSE-Stream: meldet jeder Änderung ein "change", damit weitere Bildschirme
 * (Handy, TV) ohne Neuladen denselben Stand anzeigen. Zusätzlich "buehne" als
 * Signal für die TV-Seiten, die /api/tv/buehne beobachten (Fernbedienung, Bühne).
 */
export async function GET() {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let unsubscribeBuehne: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Client ist weg; Aufräumen passiert in cancel().
        }
      };

      send({ type: "hello", at: Date.now() });
      unsubscribe = subscribe((reaktion) =>
        send({ type: "change", at: Date.now(), ...(reaktion ? { reaction: reaktion } : {}) }),
      );
      unsubscribeBuehne = subscribeBuehne(() => send({ type: "buehne", at: Date.now() }));
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 25_000);
    },
    cancel() {
      unsubscribe?.();
      unsubscribeBuehne?.();
      if (heartbeat) clearInterval(heartbeat);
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
