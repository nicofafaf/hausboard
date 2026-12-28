import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";

/** TV-Knopf „Neue Runde“: schließt die alte SCHWARZMARKT-Lobby und öffnet eine frische. */
export async function POST() {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json(
      { error: "Nur der Fernseher öffnet eine neue Runde." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const lobby = openLobby(viewer.personId, "schwarzmarkt");
  return Response.json(
    { ok: true, code: lobby.code, lobby: currentLobby(viewer.personId) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
