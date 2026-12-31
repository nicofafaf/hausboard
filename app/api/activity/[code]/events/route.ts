import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { subscribeActivity, touchActivityPlayer, viewActivity } from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

/**
 * Live-Kanal von Activity (SSE). Der TV-Kanal enthält nie den Begriff; der
 * Handy-Kanal liefert ihn nur an die Sitzung der darstellenden Person.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = activityPlayerIdForViewer(viewer);
    if (!meId) return new Response("Nicht angemeldet.", { status: 401 });
    touchActivityPlayer(code, meId);
  }

  const initial = viewActivity(code, audience, meId);
  if (!initial) return new Response("Der Raum fehlt.", { status: 404 });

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
      unsubscribe = subscribeActivity(code, () => {
        const snapshot = viewActivity(code, audience, meId);
        if (snapshot) send(snapshot);
      });
      heartbeat = setInterval(() => {
        if (meId) touchActivityPlayer(code, meId);
        send({ type: "ping", at: Date.now() });
      }, 5_000);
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
