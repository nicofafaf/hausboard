import { getViewer } from "@/lib/auth";
import { getTable } from "@/lib/cards/runtime";
import { handView, tableView } from "@/lib/cards/table";

export const dynamic = "force-dynamic";

/**
 * Ein Zug, zwei Sichten:
 * - `view=tv` liefert nur das Öffentliche und braucht keine Anmeldung.
 * - `view=hand` liefert ausschließlich die eigene Hand der Sitzung.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const table = getTable(code);
  if (!table) return Response.json({ error: "Tisch nicht gefunden" }, { status: 404 });

  const view = new URL(request.url).searchParams.get("view") ?? "tv";
  if (view !== "hand") {
    return Response.json(tableView(table), {
      headers: { "Cache-Control": "no-store" },
    });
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
