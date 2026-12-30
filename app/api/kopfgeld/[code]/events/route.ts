import { getViewer } from "@/lib/auth";
import { getKopfgeldSicht, subscribeKopfgeld } from "@/lib/kopfgeld/runtime";
import { kopfgeldPlayerIdForViewer } from "@/lib/kopfgeld/server";

export const dynamic = "force-dynamic";

/** Live-Kanal (SSE). Getrennte Sichten für TV und Handy; keine fremden Hände. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = kopfgeldPlayerIdForViewer(viewer);
    if (!meId) return new Response("Nicht angemeldet.", { status: 401 });
  }

  const initial = getKopfgeldSicht(code, meId);
  if (!initial) return new Response("Der Raum fehlt.", { status: 404 });
  if (audience === "play" && initial.art !== "hand") {
    return new Response("Dieses Gerät spielt nicht mit.", { status: 403 });
  }

  const encoder = new TextEncoder();
  // Aufräumen genau einmal: beim Abbruch der Anfrage (request.signal), beim
  // Schließen des Streams (cancel) oder wenn das Schreiben scheitert. So bleibt
  // kein toter Zuhörer und kein Timer hängen, auch wenn ein Handy ohne
  // sauberes Schließen verschwindet.
  let zu = false;
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  const aufraeumen = () => {
    if (zu) return;
    zu = true;
    unsubscribe?.();
    unsubscribe = null;
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    request.signal.removeEventListener("abort", aufraeumen);
  };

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

      send(initial);
      unsubscribe = subscribeKopfgeld(code, () => {
        if (zu) return;
        const snapshot = getKopfgeldSicht(code, meId);
        if (snapshot) send(snapshot);
        else send({ type: "ended" });
      });
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 20_000);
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
