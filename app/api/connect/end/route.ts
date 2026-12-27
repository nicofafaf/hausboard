import { getTvPageViewer } from "@/lib/auth";
import { endTvLiveSession } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

/** Der TV verlässt eine Fläche und beendet die Verbindung dazu. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { sessionId?: unknown } | null;
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  const ended = endTvLiveSession(sessionId, viewer.personId);
  return Response.json({ ok: true, ended }, { headers: { "Cache-Control": "no-store" } });
}
