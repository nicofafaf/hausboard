import { getTvPageViewer } from "@/lib/auth";
import { isConnectContext } from "@/lib/connect/code";
import { issueConnectSession } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

/** Der TV holt sich den Runden-Code für das, was gerade läuft. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) {
    return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401 });
  }
  if (viewer.role !== "TV") {
    return Response.json(
      { error: "Den Runden-Code darf nur der Fernseher lesen." },
      { status: 403 },
    );
  }
  const body = (await request.json().catch(() => null)) as {
    context?: unknown;
    roomCode?: unknown;
    game?: unknown;
  } | null;
  if (!body || !isConnectContext(body.context)) {
    return Response.json({ error: "Die Anfrage ist unbekannt." }, { status: 400 });
  }
  const roomCode = typeof body.roomCode === "string" ? body.roomCode.replace(/\D/g, "").slice(0, 6) : null;
  const game = typeof body.game === "string" ? body.game.slice(0, 40) : null;
  const result = issueConnectSession({
    tvId: viewer.personId,
    context: body.context,
    roomCode,
    game,
  });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

