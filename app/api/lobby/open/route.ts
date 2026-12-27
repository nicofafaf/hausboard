import { getTvPageViewer } from "@/lib/auth";
import { isLobbyKind, openLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/** Der TV öffnet eine Lobby für ein Ziel und bekommt Code, QR und Geräteliste. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher öffnet eine Lobby." }, { status: 403, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { kind?: unknown; game?: unknown } | null;
  if (!body || !isLobbyKind(body.kind)) {
    return Response.json({ error: "Dieses Ziel gibt es nicht." }, { status: 400, headers: NO_STORE });
  }
  const game = typeof body.game === "string" ? body.game : null;
  try {
    const lobby = openLobby(viewer.personId, body.kind, game);
    return Response.json({ ok: true, lobby }, { headers: NO_STORE });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Die Lobby ließ sich nicht öffnen." },
      { status: 409, headers: NO_STORE },
    );
  }
}
