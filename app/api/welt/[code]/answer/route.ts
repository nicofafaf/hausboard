import { getViewer } from "@/lib/auth";
import { answerWeltRoom, resolveWeltPlayer } from "@/lib/spielewelt/runtime";
import { publicWelt } from "@/lib/spielewelt/engine";
import { readWeltResume } from "@/lib/spielewelt/resume";

export const dynamic = "force-dynamic";

/**
 * Antwort aus dem Blitzduell. Auth über die bestehende Sitzung, bei einem
 * gesperrten/neu geladenen Handy zusätzlich über den Resume-Token. Die Zeit
 * kommt vom Server, `clientMs` ist nur Diagnose.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  if (viewer.kind === "family" && viewer.role === "TV") {
    return Response.json({ error: "Du hast keinen Zugang. Frag eine berechtigte Person." }, { status: 403 });
  }
  const sessionId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const token = await readWeltResume(code);
  const playerId = resolveWeltPlayer(code, sessionId, token);
  if (!playerId) return Response.json({ error: "Du bist nicht in diesem Raum. Tritt neu bei." }, { status: 403 });

  let body: { optionId?: unknown; clientMs?: unknown; round?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }
  const optionId = typeof body.optionId === "string" ? body.optionId : "";
  const clientMs = Number(body.clientMs);
  const round = Number(body.round);
  if (!optionId) return Response.json({ error: "Das Feld fehlt. Lade die Seite neu." }, { status: 400 });

  const { room, error } = answerWeltRoom(
    code,
    playerId,
    optionId,
    clientMs,
    Number.isFinite(round) ? round : undefined,
  );
  if (!room) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  if (error) {
    // Den aktuellen Reiz mitschicken: Ein Handy, das eine Runde hinterher ist,
    // aktualisiert sich sofort, statt den nächsten Tipp zu verlieren.
    return Response.json(
      { error, state: publicWelt(room, "play", Date.now(), playerId) },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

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
