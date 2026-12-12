import { getViewer } from "@/lib/auth";
import { now } from "@/lib/clock";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildTvHouseView, tvHaushaltStamp } from "@/lib/haushalt/tvEvening";
import { loadSnapshot } from "@/lib/repo";
import { readCloseMark } from "@/lib/tv/closeMark";

export const dynamic = "force-dynamic";

/**
 * Nur das, was sich am TV ändern kann: Punkte je Person und die offenen
 * Aufgaben. Kein HTML, keine Bilder. Bleibt der Stempel gleich, antwortet der
 * Server mit 304 und der TV zeichnet nichts neu.
 */
export async function GET(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const closeMark = await readCloseMark();
  const view = buildTvHouseView({
    tasks: buildTaskViews(snapshot),
    people: snapshot.people,
    completions: snapshot.completions,
    dayKey,
    now: now(),
    closeMark,
  });
  const stamp = tvHaushaltStamp(view);
  const etag = `"${stamp}"`;

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, "Cache-Control": "no-store" },
    });
  }

  return Response.json(
    { stamp, view },
    { headers: { ETag: etag, "Cache-Control": "no-store" } },
  );
}
