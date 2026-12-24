import { isHousehold } from "@/lib/access";
import { getTvPageViewer, getViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadZugView, startZugDraw } from "@/lib/zug/server";
import { setTvStage } from "@/lib/tv/buehne";

export const dynamic = "force-dynamic";

/** Der TV und das Handy lesen den gültigen Zug dieser Woche. */
export async function GET() {
  // Der TV liest mit seinem eigenen Geräte-Cookie, das Handy mit der Sitzung.
  const viewer = (await getViewer()) ?? (await getTvPageViewer());
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  const view = await loadZugView(todayKey());
  return Response.json({ view }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Start oder einmaliger Neustart. Nur ein Bewohner, nur mit Bestätigung.
 * Danach steht die TV-Bühne auf „zug“, damit der Fernseher den Zug zeigt.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  if (!isHousehold(viewer)) {
    return Response.json(
      { error: "Den Wochenzug startet ein Bewohner. Frag eine Bewohner-Person." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  if (!body || body.confirm !== true) {
    return Response.json(
      { error: "Der Zug ist noch nicht bestätigt. Bestätige ihn zuerst." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const dayKey = todayKey();
  const result = await startZugDraw(viewer, dayKey, true);
  if (!result.ok) {
    return Response.json(
      { error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  await setTvStage("zug", viewer.personId);
  return Response.json(
    { ok: true, view: result.view },
    { headers: { "Cache-Control": "no-store" } },
  );
}
