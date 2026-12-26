import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { publicActivity } from "@/lib/activity/engine";
import {
  addActivityTeamInRoom,
  answerActivityRoom,
  claimActivityPresenterInRoom,
  nextActivityTurnInRoom,
  renameActivityTeamInRoom,
  resetActivityRoom,
  setActivityRoundsInRoom,
  setActivityTeamInRoom,
  startActivityRoom,
  touchActivityPlayer,
} from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

interface ActionBody {
  action?: unknown;
  teamId?: unknown;
  name?: unknown;
  rounds?: unknown;
  force?: unknown;
  outcome?: unknown;
  termId?: unknown;
}

/**
 * Eine Aktion des Handys (nie des TVs). Die Person kommt aus der Sitzung;
 * der Server prüft jede Rolle: Gastgeber-Person für Start/Teams/Runden/Weiter,
 * nur die darstellende Person für Richtig/Weiter, nur das aktive Team fürs Ziehen.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  const meId = activityPlayerIdForViewer(viewer);
  if (!viewer || !meId) {
    return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401 });
  }

  let body: ActionBody = {};
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return Response.json({ error: "Die Anfrage ist unvollständig." }, { status: 400 });
  }
  const action = typeof body.action === "string" ? body.action : "";
  touchActivityPlayer(code, meId);

  const respond = (result: { room: ReturnType<typeof startActivityRoom>["room"]; error: string | null }) => {
    if (!result.room) {
      return Response.json(
        { ok: false, error: result.error ?? "Den Raum gibt es nicht mehr." },
        { status: 404 },
      );
    }
    return Response.json(
      {
        ok: result.error === null,
        error: result.error,
        state: publicActivity(result.room, "play", Date.now(), meId),
      },
      { status: result.error === null ? 200 : 409, headers: { "Cache-Control": "no-store" } },
    );
  };

  switch (action) {
    case "team":
      return respond(
        setActivityTeamInRoom(code, meId, typeof body.teamId === "string" ? body.teamId : ""),
      );
    case "rename":
      return respond(
        renameActivityTeamInRoom(
          code,
          meId,
          typeof body.teamId === "string" ? body.teamId : "",
          typeof body.name === "string" ? body.name : "",
        ),
      );
    case "addTeam":
      return respond(addActivityTeamInRoom(code, meId));
    case "rounds":
      return respond(setActivityRoundsInRoom(code, meId, Number(body.rounds)));
    case "start":
      return respond(startActivityRoom(code, meId));
    case "claim":
      return respond(claimActivityPresenterInRoom(code, meId, body.force === true));
    case "answer": {
      const outcome = body.outcome === "richtig" || body.outcome === "weiter" ? body.outcome : null;
      if (!outcome) return Response.json({ error: "Unbekannte Antwort." }, { status: 400 });
      return respond(
        answerActivityRoom(code, meId, outcome, typeof body.termId === "string" ? body.termId : undefined),
      );
    }
    case "next":
      return respond(nextActivityTurnInRoom(code, meId));
    case "reset":
      return respond(resetActivityRoom(code, meId));
    default:
      return Response.json({ error: "Unbekannte Aktion." }, { status: 400 });
  }
}
