import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { publicActivity } from "@/lib/activity/engine";
import {
  addActivityGuestInRoom,
  getActivityRoom,
  removeActivityPlayerFromRoom,
  setActivitySpielzeitInRoom,
  setActivityTeamCountInRoom,
  setEigeneActivityTerms,
  spinActivityTeamsInRoom,
  startActivityRoom,
  touchActivityPlayer,
} from "@/lib/activity/runtime";
import { ladeEigeneActivityTerms } from "@/lib/activity/eigene";

export const dynamic = "force-dynamic";

interface AdminBody {
  action?: unknown;
  count?: unknown;
  name?: unknown;
  teamId?: unknown;
  player?: unknown;
  spielzeit?: unknown;
}

/**
 * Kompakte Admin-Steuerleiste am Handy: Team-Anzahl, Zufällig mischen, Gast
 * ohne Handy hinzufügen, Spieler entfernen, Partie starten. Erlaubt ist nur
 * die Admin-Rolle (Leitung); Gäste sehen und bedienen die Leiste nicht. Der
 * Server bleibt maßgeblich; das TV-Handy und alle anderen sehen denselben Stand.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  const meId = activityPlayerIdForViewer(viewer);
  if (!viewer || !meId) {
    return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401 });
  }

  let body: AdminBody = {};
  try {
    body = (await request.json()) as AdminBody;
  } catch {
    return Response.json({ error: "Die Anfrage ist unvollständig." }, { status: 400 });
  }

  const room = getActivityRoom(code);
  if (!room || room.closed) {
    return Response.json({ error: "Den Raum gibt es nicht mehr." }, { status: 404 });
  }
  const isAdmin = viewer.kind === "family" && viewer.role === "ADMIN";
  if (!isAdmin) {
    return Response.json({ error: "Nur die Leitung bedient die Steuerleiste." }, { status: 403 });
  }
  touchActivityPlayer(code, meId);

  const actor = room.hostId;
  const action = typeof body.action === "string" ? body.action : "";
  let result: { room: ReturnType<typeof getActivityRoom>; error: string | null };
  switch (action) {
    case "teamCount":
      result = setActivityTeamCountInRoom(code, actor, Number(body.count));
      break;
    case "teamZufall":
      result = spinActivityTeamsInRoom(code, actor);
      break;
    case "addGuest":
      result = addActivityGuestInRoom(
        code,
        actor,
        typeof body.name === "string" ? body.name : "",
        typeof body.teamId === "string" ? body.teamId : null,
      );
      break;
    case "removePlayer":
      result = removeActivityPlayerFromRoom(code, typeof body.player === "string" ? body.player : "");
      break;
    case "spielzeit":
      result = setActivitySpielzeitInRoom(code, actor, Number(body.spielzeit));
      break;
    case "start": {
      const eigene = await ladeEigeneActivityTerms();
      setEigeneActivityTerms(eigene);
      result = startActivityRoom(code, actor, false, eigene);
      break;
    }
    default:
      return Response.json({ error: "Diese Aktion kennt das Admin-Handy nicht." }, { status: 400 });
  }

  const latest = getActivityRoom(code) ?? room;
  return Response.json(
    {
      ok: result.error === null,
      error: result.error,
      state: publicActivity(latest, "play", Date.now(), meId),
    },
    { status: result.error === null ? 200 : 409, headers: { "Cache-Control": "no-store" } },
  );
}
