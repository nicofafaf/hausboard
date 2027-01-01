import { getTvPageViewer } from "@/lib/auth";
import { listShoppingItems } from "@/lib/repo";
import { buildTvEinkauf, type TvEinkaufView } from "@/lib/tv/einkauf";

export const dynamic = "force-dynamic";

/**
 * W5 P9: Live-Stand der Einkaufsliste für den TV. Kleine Antwort ohne HTML,
 * `no-store`: der TV fragt sie im kurzen Takt und sofort nach jedem
 * SSE-Signal „change“ ab.
 */
export async function GET() {
  const viewer = await getTvPageViewer();
  if (!viewer) {
    return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  try {
    const items = await listShoppingItems();
    const view: TvEinkaufView = buildTvEinkauf(items);
    return Response.json(view, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Einkauf nicht erreichbar." }, { status: 503 });
  }
}
