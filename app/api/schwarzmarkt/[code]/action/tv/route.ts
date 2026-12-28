import { getTvPageViewer } from "@/lib/auth";
import { applySchwarzmarktAction } from "@/lib/schwarzmarkt/runtime";
import { parseSchwarzmarktTvAktion } from "@/lib/schwarzmarkt/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/** TV-Aktion: Einstellungen, Start, NOCHMAL – nur für den Fernseher, der die Lobby hält. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json(
      { ok: false, error: "Nur der Fernseher leitet die Runde." },
      { status: 403, headers: NO_STORE },
    );
  }
  const body = await request.json().catch(() => null);
  const aktion = parseSchwarzmarktTvAktion(body);
  if (!aktion) {
    return Response.json({ ok: false, error: "Unbekannte Aktion." }, { status: 400, headers: NO_STORE });
  }
  const cleanCode = String(code).replace(/\D/g, "").slice(0, 4);
  const result = applySchwarzmarktAction(cleanCode, { art: "tv", tvId: viewer.personId }, aktion);
  if (result.code === 404) {
    return Response.json(
      { ok: false, error: result.fehler ?? "Die Runde gibt es nicht mehr.", code: 404 },
      { status: 404, headers: NO_STORE },
    );
  }
  return Response.json(
    { ok: result.ok, error: result.fehler, sicht: result.sicht ?? null },
    { status: result.ok ? 200 : result.code, headers: NO_STORE },
  );
}
