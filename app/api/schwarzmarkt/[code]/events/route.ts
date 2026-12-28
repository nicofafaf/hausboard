import { getViewer } from "@/lib/auth";
import { getSchwarzmarktSicht, subscribeSchwarzmarkt } from "@/lib/schwarzmarkt/runtime";
import { schwarzmarktPlayerIdForViewer } from "@/lib/schwarzmarkt/server";

export const dynamic = "force-dynamic";

/** Live-Kanal (SSE). Getrennte Sichten für TV und Handy; keine fremden Geheimnisse. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cleanCode = String(code).replace(/\D/g, "").slice(0, 4);
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = schwarzmarktPlayerIdForViewer(viewer);
    if (!meId) return new Response("Nicht angemeldet.", { status: 401 });
  }

  const initial = getSchwarzmarktSicht(cleanCode, meId);
  if (!initial) return new Response("Der Raum fehlt.", { status: 404 });
  if (audience === "play" && initial.art !== "hand") {
    return new Response("Dieses Gerät spielt nicht mit.", { status: 403 });
  }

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
      unsubscribe = subscribeSchwarzmarkt(cleanCode, () => {
        const snapshot = getSchwarzmarktSicht(cleanCode, meId);
        if (snapshot) send(snapshot);
        else send({ type: "ended" });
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
