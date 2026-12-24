import { viewWelt, subscribeWelt } from "@/lib/spielewelt/runtime";

export const dynamic = "force-dynamic";

/**
 * Live-Kanal der Spielewelt (SSE) – derselbe Weg wie bei den bestehenden
 * Spielen, nur unter /api/welt. `view=tv` sieht die Bühne, `view=play` das
 * Handy; die richtige Antwort wird in beiden Fällen erst nach der Auflösung
 * ausgeliefert.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const url = new URL(request.url);
  const audience = url.searchParams.get("view") === "tv" ? "tv" : "play";
  const me = url.searchParams.get("me");
  const initial = viewWelt(code, audience, me);
  if (!initial) return new Response("Der Raum fehlt. Starte eine neue Runde.", { status: 404 });

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Client weg – Aufräumen in cancel().
        }
      };

      send(initial);
      unsubscribe = subscribeWelt(code, () => {
        const snapshot = viewWelt(code, audience, me);
        if (snapshot) send(snapshot);
      });
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 20_000);
    },
    cancel() {
      unsubscribe?.();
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
