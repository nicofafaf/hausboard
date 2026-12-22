import { getTvPageViewer } from "@/lib/auth";
import { isTvCounts, isTvStage, readTvStage, setTvStage } from "@/lib/tv/buehne";

export const dynamic = "force-dynamic";

/** Der TV liest den Stand alle 250 ms. */
export async function GET() {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const state = await readTvStage();
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}

/** Das Handy setzt den Zustand. Gäste und der TV selbst dürfen das nicht. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (viewer.kind !== "family" || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ error: "Nur für die Familie" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    stage?: unknown;
    counts?: unknown;
  } | null;
  if (!body || !isTvStage(body.stage)) {
    return Response.json({ error: "Unbekannter Zustand" }, { status: 400 });
  }
  // Die Zählung ist freiwillig; wenn sie kommt, muss sie stimmen.
  if (body.counts !== undefined && !isTvCounts(body.counts)) {
    return Response.json({ error: "Ungültige Zählung" }, { status: 400 });
  }
  const state = await setTvStage(
    body.stage,
    viewer.personId,
    body.counts === undefined ? null : body.counts,
  );
  return Response.json({ ok: true, ...state }, { headers: { "Cache-Control": "no-store" } });
}
