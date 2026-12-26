import { publicActivity } from "@/lib/activity/engine";
import { latestActivityRoom } from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

/**
 * Jüngster Activity-Raum für den Fernseher, der noch keinen Raumcode kennt.
 * `view=tv` liefert nur die öffentliche Bühne – nie den Begriff.
 */
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get("view") !== "tv") {
    return Response.json({ error: "Nur der TV fragt diesen Stand ab." }, { status: 403 });
  }
  const room = latestActivityRoom();
  return Response.json(
    room ? publicActivity(room, "tv", Date.now()) : null,
    { headers: { "Cache-Control": "no-store" } },
  );
}
