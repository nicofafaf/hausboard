import { getTvPageViewer } from "@/lib/auth";
import { openTvActivityRoom } from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

/** TV-Knopf „Neue Runde“: öffnet eine frische Lobby; der alte Code verfällt. */
export async function POST() {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher öffnet eine neue Runde." }, { status: 403 });
  }
  const room = openTvActivityRoom(viewer.personId);
  return Response.json(
    { ok: true, code: room.code },
    { headers: { "Cache-Control": "no-store" } },
  );
}
