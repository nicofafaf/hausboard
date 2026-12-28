import { getViewer } from "@/lib/auth";
import { applyKopfgeldAction } from "@/lib/kopfgeld/runtime";
import { kopfgeldPlayerIdForViewer, parseKopfgeldAktion } from "@/lib/kopfgeld/server";

export const dynamic = "force-dynamic";

/** Handy-Aktion: nur für die eigene Kennung, nie für einen anderen Spieler. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  const meId = kopfgeldPlayerIdForViewer(viewer);
  if (!viewer || !meId) {
    return Response.json({ ok: false, error: "Du bist nicht angemeldet." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const aktion = parseKopfgeldAktion(body);
  if (!aktion) {
    return Response.json({ ok: false, error: "Unbekannte Aktion." }, { status: 400 });
  }
  const result = applyKopfgeldAction(code, { art: "hand", spielerId: meId }, aktion);
  if (result.code === 404 || !result.sicht) {
    return Response.json(
      { ok: false, error: result.fehler ?? "Die Runde gibt es nicht mehr." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    { ok: result.ok, error: result.fehler, state: result.sicht },
    { status: result.ok ? 200 : result.code === 403 ? 403 : 409, headers: { "Cache-Control": "no-store" } },
  );
}
