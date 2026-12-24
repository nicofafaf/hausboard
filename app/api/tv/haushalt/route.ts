import { getTvPageViewer } from "@/lib/auth";
import { now } from "@/lib/clock";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildTvHouseView, tvHaushaltStamp, type TvHouseView } from "@/lib/haushalt/tvEvening";
import { loadSnapshot } from "@/lib/repo";
import { readCloseMark } from "@/lib/tv/closeMark";
import { liveCacheStats, liveHouseCache, type LivePayload } from "@/lib/tv/liveCache";

export const dynamic = "force-dynamic";

/** Eine Auswertung: Datenbank lesen, Ansicht bauen, Stempel bilden. */
async function loadLive(): Promise<LivePayload<TvHouseView>> {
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
  return { stamp: tvHaushaltStamp(view), view };
}

/**
 * Nur das, was sich am TV ändern kann: Punkte je Person und die offenen
 * Aufgaben. Kein HTML, keine Bilder. Bleibt der Stempel gleich, antwortet der
 * Server mit 304 und der TV zeichnet nichts neu.
 *
 * Runde AM: Alle TVs teilen sich ein Ergebnis (1 s Haltbarkeit, gleicher
 * ETag). Die Zähler in den Kopfzeilen zeigen, wie oft wirklich gerechnet
 * wurde — für die Last-Messung.
 */
export async function GET(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });

  const { payload, hit } = await liveHouseCache().get(loadLive);
  const etag = `"${payload.stamp}"`;
  const stats = liveCacheStats();
  const headers: Record<string, string> = {
    ETag: etag,
    "Cache-Control": "no-store",
    "x-hb-live": hit ? "hit" : "miss",
    "x-hb-loads": String(stats.loads),
    "x-hb-hits": String(stats.hits),
  };

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  return Response.json(payload, { headers });
}
