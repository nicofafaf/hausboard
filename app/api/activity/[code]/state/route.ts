import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { touchActivityPlayer, viewActivity } from "@/lib/activity/runtime";
import { settleActivityRoom } from "@/lib/spiele/settle";

export const dynamic = "force-dynamic";

/**
 * JSON-Fallback und Lebenszeichen für Activity. `view=tv` sieht nur Bühne,
 * Kategorie, Timer und Punkte – niemals den Begriff. `view=play` bekommt den
 * Begriff nur, wenn die Sitzung zur darstellenden Person gehört.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = activityPlayerIdForViewer(viewer);
    if (!meId) {
      return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401 });
    }
    // Jeder Abruf am Handy ist ein Lebenszeichen für die Jury-Berechtigung.
    touchActivityPlayer(code, meId);
  }

  const room = viewActivity(code, audience, meId);
  if (!room) {
    return Response.json({ error: "Der Raum fehlt. Eröffne eine neue Runde." }, { status: 404 });
  }
  // Beendete Partie einmalig in die Spiel-Chronik übernehmen.
  await settleActivityRoom(code);
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
