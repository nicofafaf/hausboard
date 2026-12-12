import { getPackSession, subscribePackSession, updatePackSession } from "@/lib/packs/session";
import { isPackTier } from "@/lib/packs/tiers";

export const dynamic = "force-dynamic";

/** JSON-Fallback für den TV. `?stream=1` hält den Stand offen (SSE). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const state = getPackSession(code);
  if (!state) return Response.json({ error: "Sitzung nicht gefunden" }, { status: 404 });
  const stream = new URL(request.url).searchParams.get("stream") === "1";
  if (!stream) return Response.json(state, { headers: { "Cache-Control": "no-store" } });

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Client weg: cancel räumt auf.
        }
      };
      send(state);
      unsubscribe = subscribePackSession(code, () => {
        const current = getPackSession(code);
        if (current) send(current);
      });
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 20_000);
    },
    cancel() {
      unsubscribe?.();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

/** Das Handy schreibt den Riss-Stand. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const body = (await request.json().catch(() => null)) as {
    phase?: "zu" | "riss" | "offen";
    progress?: number;
    notches?: number;
    cards?: unknown;
  } | null;
  if (!body) return Response.json({ error: "Kein Stand" }, { status: 400 });

  const phase = body.phase === "offen" || body.phase === "riss" || body.phase === "zu" ? body.phase : undefined;
  const progress = typeof body.progress === "number" ? body.progress : undefined;
  const notches = typeof body.notches === "number" ? body.notches : undefined;
  const cards = Array.isArray(body.cards)
    ? (body.cards as {
        recipeId?: unknown;
        name?: unknown;
        stage?: unknown;
        tier?: unknown;
        isNew?: unknown;
        duplicate?: unknown;
      }[])
        .filter((card) => typeof card?.name === "string" && typeof card?.recipeId === "string")
        .slice(0, 7)
        .map((card) => ({
          recipeId: String(card.recipeId).slice(0, 80),
          name: String(card.name).slice(0, 120),
          stage: String(card.stage ?? "alltag").slice(0, 40),
          tier: typeof card.tier === "string" && isPackTier(card.tier) ? card.tier : ("bronze" as const),
          isNew: card.isNew !== false,
          duplicate: card.duplicate === true,
        }))
    : undefined;

  const next = updatePackSession(code, { phase, progress, notches, cards });
  if (!next) return Response.json({ error: "Sitzung nicht gefunden" }, { status: 404 });
  return Response.json({ ok: true, progress: next.progress, phase: next.phase });
}
