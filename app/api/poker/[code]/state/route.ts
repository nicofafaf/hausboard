import { getViewer } from "@/lib/auth";
import { pokerHand, pokerView } from "@/lib/cards/poker";
import { getPoker } from "@/lib/cards/pokerRuntime";

export const dynamic = "force-dynamic";

/** `view=hand` liefert ausschließlich die eigene Hand der Sitzung. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const wantsHand = new URL(request.url).searchParams.get("view") === "hand";
  const table = getPoker(code);
  if (!table) return Response.json({ error: "Tisch nicht gefunden" }, { status: 404 });

  if (!wantsHand) {
    return Response.json(pokerView(table), { headers: { "Cache-Control": "no-store" } });
  }

  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  try {
    return Response.json(pokerHand(table, playerId), {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return Response.json({ error: "Kein Platz an diesem Tisch" }, { status: 403 });
  }
}
