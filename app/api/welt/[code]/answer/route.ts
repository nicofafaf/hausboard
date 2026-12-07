import { getViewer } from "@/lib/auth";
import { answerWeltRoom } from "@/lib/spielewelt/runtime";
import { publicWelt } from "@/lib/spielewelt/engine";

export const dynamic = "force-dynamic";

/**
 * Antwort aus dem Blitzduell. Auth über die bestehende Sitzung (Familie oder
 * Gast), die Zeit kommt vom Server. `clientMs` ist nur Diagnose.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;

  let body: { optionId?: unknown; clientMs?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }
  const optionId = typeof body.optionId === "string" ? body.optionId : "";
  const clientMs = Number(body.clientMs);
  if (!optionId) return Response.json({ error: "Kein Feld" }, { status: 400 });

  const { room, error } = answerWeltRoom(code, playerId, optionId, clientMs);
  if (!room) return Response.json({ error: "Raum nicht gefunden" }, { status: 404 });
  if (error) return Response.json({ error }, { status: 409 });

  const mine = room.answers.find((answer) => answer.playerId === playerId);
  return Response.json(
    {
      ok: true,
      ms: mine?.serverMs ?? null,
      state: publicWelt(room, "play", Date.now(), playerId),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
