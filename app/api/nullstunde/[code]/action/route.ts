import { getViewer } from "@/lib/auth";
import { applyNullstundeAction } from "@/lib/nullstunde/runtime";
import { nullstundePlayerIdForViewer, parseNullstundeHandAktion } from "@/lib/nullstunde/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/** Handy-Aktion: nur für die eigene Kennung, nie für einen anderen Spieler. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  const meId = nullstundePlayerIdForViewer(viewer);
  if (!viewer || !meId) {
    return Response.json({ ok: false, error: "Du bist nicht angemeldet." }, { status: 401, headers: NO_STORE });
  }
  const body = await request.json().catch(() => null);
  const aktion = parseNullstundeHandAktion(body);
  if (!aktion) {
    return Response.json({ ok: false, error: "Unbekannte Aktion." }, { status: 400, headers: NO_STORE });
  }
  const cleanCode = String(code).replace(/\D/g, "").slice(0, 4);
  const result = applyNullstundeAction(cleanCode, { art: "hand", spielerId: meId }, aktion);
  if (result.code === 404 || !result.sicht) {
    return Response.json(
      { ok: false, error: result.fehler ?? "Die Runde gibt es nicht mehr.", code: 404 },
      { status: 404, headers: NO_STORE },
    );
  }
  if (result.sicht.art !== "hand") {
    return Response.json(
      { ok: false, error: "Du spielst nicht in dieser Runde mit.", code: 403 },
      { status: 403, headers: NO_STORE },
    );
  }
  return Response.json(
    { ok: result.ok, error: result.fehler, sicht: result.sicht },
    { status: result.ok ? 200 : result.code, headers: NO_STORE },
  );
}
