import { getViewer } from "@/lib/auth";
import { getRoom, subscribeRoom, viewRoom } from "@/lib/games/runtime";
import { creditPartyTaler } from "@/lib/familieparty/taler";

export const dynamic = "force-dynamic";

/** Live-Stand eines Spielraums. `view=tv` sieht den Begriff, `view=play` nicht. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";
  const viewer = audience === "play" ? await getViewer() : null;
  const viewerId =
    viewer?.kind === "family"
      ? `p:${viewer.personId}`
      : viewer?.kind === "guest"
        ? `g:${viewer.sessionId}`
        : null;
  const raw = getRoom(code);
  if (raw?.game === "familieparty") await creditPartyTaler(raw);
  const initial = viewRoom(code, audience, viewerId);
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
      unsubscribe = subscribeRoom(code, () => {
        const current = getRoom(code);
        if (current?.game === "familieparty") void creditPartyTaler(current);
        const snapshot = viewRoom(code, audience, viewerId);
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
