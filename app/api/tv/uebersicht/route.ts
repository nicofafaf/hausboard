import { getTvPageViewer } from "@/lib/auth";
import { isTvKachel, readTvKachel, setTvKachel } from "@/lib/tv/uebersicht";

export const dynamic = "force-dynamic";

/** Der TV liest, welche Kachel groß steht. */
export async function GET() {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  return Response.json(readTvKachel(), { headers: { "Cache-Control": "no-store" } });
}

/** Das Handy setzt die Kachel. Gäste und der TV dürfen das nicht. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  if (viewer.kind !== "family" || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ error: "Das ist nur für die Familie. Melde dich als Familienmitglied an." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { kachel?: unknown } | null;
  if (!body) return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  if (body.kachel !== null && !isTvKachel(body.kachel)) {
    return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }
  const state = setTvKachel(body.kachel ?? null);
  return Response.json({ ok: true, ...state }, { headers: { "Cache-Control": "no-store" } });
}
