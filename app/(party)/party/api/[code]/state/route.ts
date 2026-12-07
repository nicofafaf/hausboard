import { getViewer } from "@/lib/auth";
import { partyHand, partyView } from "@/lib/party/game";
import { getParty } from "@/lib/party/runtime";

export const dynamic = "force-dynamic";

/**
 * Taktgeber des Abends: jedes Lesen lässt die 45-Sekunden-Uhr weiterlaufen,
 * damit der Server auch ohne Klick würfelt.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const party = getParty(code);
  if (!party) return Response.json({ error: "Partie nicht gefunden" }, { status: 404 });

  const wantsHand = new URL(request.url).searchParams.get("view") === "hand";
  if (!wantsHand) {
    return Response.json(partyView(party), { headers: { "Cache-Control": "no-store" } });
  }

  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  try {
    return Response.json(partyHand(party, playerId), {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return Response.json({ error: "Kein Platz in dieser Partie" }, { status: 403 });
  }
}
