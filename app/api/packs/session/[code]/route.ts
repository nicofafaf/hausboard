import { getPackSession, updatePackSession } from "@/lib/packs/session";
import { isPackTier } from "@/lib/packs/tiers";

export const dynamic = "force-dynamic";

/** So oft liest der TV den Stand aus der Datenbank. */
const STREAM_POLL_MS = 120;

/** JSON-Fallback für den TV. `?stream=1` hält den Stand offen (SSE). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const state = await getPackSession(code);
  if (!state) return Response.json({ error: "Die Sitzung fehlt. Lade die Seite neu." }, { status: 404 });
  const stream = new URL(request.url).searchParams.get("stream") === "1";
  if (!stream) return Response.json(state, { headers: { "Cache-Control": "no-store" } });

  const encoder = new TextEncoder();
  let poll: ReturnType<typeof setInterval> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let last = "";
      const stop = () => {
        closed = true;
        if (poll) clearInterval(poll);
        if (heartbeat) clearInterval(heartbeat);
        poll = null;
        heartbeat = null;
      };
      const send = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Client weg: cancel räumt auf.
          stop();
        }
      };
      const tick = async () => {
        if (closed) return;
        const current = await getPackSession(code).catch(() => null);
        if (!current) {
          // Sitzung abgelaufen: Strom schließen, der TV fragt dann neu.
          stop();
          try {
            controller.close();
          } catch {
            // schon zu.
          }
          return;
        }
        const stamp = `${current.updatedAt}:${current.phase}:${current.cards.length}:${current.notches}`;
        if (stamp === last) return;
        last = stamp;
        send(current);
      };
      void tick();
      poll = setInterval(() => void tick(), STREAM_POLL_MS);
      heartbeat = setInterval(() => send({ type: "ping", at: Date.now() }), 20_000);
    },
    cancel() {
      if (poll) clearInterval(poll);
      if (heartbeat) clearInterval(heartbeat);
      poll = null;
      heartbeat = null;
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
  if (!body) return Response.json({ error: "Der Stand fehlt. Lade die Seite neu." }, { status: 400 });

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
        timeMinutes?: unknown;
        category?: unknown;
        categoryId?: unknown;
        accent?: unknown;
        garnishIndex?: unknown;
        hash?: unknown;
        ingredients?: unknown;
        portions?: unknown;
        serial?: unknown;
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
          timeMinutes: typeof card.timeMinutes === "number" ? card.timeMinutes : null,
          category: typeof card.category === "string" ? card.category.slice(0, 60) : "",
          categoryId: typeof card.categoryId === "string" ? card.categoryId.slice(0, 40) : "",
          accent: typeof card.accent === "string" ? card.accent.slice(0, 20) : "",
          garnishIndex: typeof card.garnishIndex === "number" ? card.garnishIndex : 0,
          hash: typeof card.hash === "number" ? card.hash : 0,
          ingredients: Array.isArray(card.ingredients)
            ? (card.ingredients as { name?: unknown; quantity?: unknown }[])
                .filter((entry) => typeof entry?.name === "string")
                .slice(0, 12)
                .map((entry) => ({
                  name: String(entry.name).slice(0, 80),
                  quantity:
                    typeof entry.quantity === "string" ? entry.quantity.slice(0, 40) : null,
                }))
            : [],
          portions: typeof card.portions === "number" ? card.portions : 4,
          serial: typeof card.serial === "string" ? card.serial.slice(0, 40) : "",
        }))
    : undefined;

  const next = await updatePackSession(code, { phase, progress, notches, cards });
  if (!next) return Response.json({ error: "Die Sitzung fehlt. Lade die Seite neu." }, { status: 404 });
  return Response.json({ ok: true, progress: next.progress, phase: next.phase });
}
