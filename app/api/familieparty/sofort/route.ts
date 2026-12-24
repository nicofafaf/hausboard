import { getViewer } from "@/lib/auth";
import { inputSofort, joinSofort, openSofort, startSofort } from "@/lib/familieparty/sofort";
import type { FamilyMinigameId, FamilyMinigameInput } from "@/lib/familieparty/minigames/types";

export const dynamic = "force-dynamic";

function viewerPlayer(viewer: Awaited<ReturnType<typeof getViewer>>) {
  if (!viewer) return null;
  if (viewer.kind === "family") {
    return { id: `p:${viewer.personId}`, name: viewer.name, guest: false };
  }
  return { id: `g:${viewer.sessionId}`, name: "Gast", guest: true };
}

export async function POST(request: Request) {
  let body: {
    action?: string;
    code?: string;
    token?: string;
    gameId?: string;
    input?: FamilyMinigameInput;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }

  try {
    if (body.action === "open" && body.gameId) {
      const opened = openSofort(body.gameId as FamilyMinigameId);
      return Response.json({ ok: true, code: opened.room.code, token: opened.token });
    }
    if (body.action === "join" && body.code) {
      const viewer = await getViewer();
      const player = viewerPlayer(viewer);
      if (!player) return Response.json({ ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
      joinSofort(body.code, player);
      return Response.json({ ok: true });
    }
    if (body.action === "start" && body.code && body.token) {
      startSofort(body.code, body.token);
      return Response.json({ ok: true });
    }
    if (body.action === "input" && body.code && body.input) {
      const viewer = await getViewer();
      const player = viewerPlayer(viewer);
      if (!player) return Response.json({ ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
      inputSofort(body.code, player.id, body.input);
      return Response.json({ ok: true });
    }
    return Response.json({ ok: false, error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Das hat nicht geklappt. Versuche es erneut." },
      { status: 400 },
    );
  }
}
