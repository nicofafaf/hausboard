import { getViewer } from "@/lib/auth";
import { getTable } from "@/lib/cards/runtime";
import { handView, tableView } from "@/lib/cards/table";
import { schwimmenHand, schwimmenView } from "@/lib/cards/schwimmen";
import { getSchwimmen } from "@/lib/cards/schwimmenRuntime";

export const dynamic = "force-dynamic";

/**
 * Ein Zug, zwei Sichten:
 * - `view=tv` liefert nur das Öffentliche und braucht keine Anmeldung.
 * - `view=hand` liefert ausschließlich die eigene Hand der Sitzung.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const view = new URL(request.url).searchParams.get("view") ?? "tv";
  const wantsHand = view === "hand";

  const schwimmen = getSchwimmen(code);
  if (schwimmen) {
    if (!wantsHand) {
      return Response.json(schwimmenView(schwimmen), { headers: { "Cache-Control": "no-store" } });
    }
    const viewer = await getViewer();
    if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
    const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
    try {
      return Response.json(schwimmenHand(schwimmen, playerId), {
        headers: { "Cache-Control": "no-store, private" },
      });
    } catch {
      return Response.json({ error: "Kein Platz an diesem Tisch" }, { status: 403 });
    }
  }

  const table = getTable(code);
  if (!table) return Response.json({ error: "Tisch nicht gefunden" }, { status: 404 });

  if (!wantsHand) {
    return Response.json(tableView(table), { headers: { "Cache-Control": "no-store" } });
  }

  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  try {
    return Response.json(handView(table, playerId), {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return Response.json({ error: "Kein Platz an diesem Tisch" }, { status: 403 });
  }
}
