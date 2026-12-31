import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { publicActivity } from "@/lib/activity/engine";
import {
  answerActivityRoom,
  buzzActivityRoom,
  buzzerWertungActivityRoom,
  claimActivityPresenterInRoom,
  errateActivityRoom,
  finishBoardCardInRoom,
  jokerActivityRoom,
  juryVoteActivityRoom,
  rollBoardActivityRoom,
  setActivityFigurInRoom,
  setActivityTeamInRoom,
  testWeiterActivityRoom,
  testZurLobbyActivityRoom,
  touchActivityPlayer,
  waehleRisikoInRoom,
} from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

interface ActionBody {
  action?: unknown;
  teamId?: unknown;
  figur?: unknown;
  farbe?: unknown;
  name?: unknown;
  force?: unknown;
  outcome?: unknown;
  vote?: unknown;
  termId?: unknown;
  risiko?: unknown;
}

/**
 * Eine Aktion des Handys (nie des TVs): Team wechseln, Begriff holen, Richtig
 * oder Weiter. Start, Runden, Zugzeit und Teams verwaltet allein der TV.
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

  const respond = (result: { room: ReturnType<typeof setActivityTeamInRoom>["room"]; error: string | null }) => {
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
    case "figur":
      return respond(
        setActivityFigurInRoom(
          code,
          meId,
          typeof body.figur === "string" ? body.figur : "",
          typeof body.farbe === "string" ? body.farbe : "",
        ),
      );
    case "team":
      return respond(
        setActivityTeamInRoom(code, meId, typeof body.teamId === "string" ? body.teamId : ""),
      );
    case "claim":
      return respond(claimActivityPresenterInRoom(code, meId, body.force === true));
    case "wurf":
      return respond(rollBoardActivityRoom(code, meId));
    case "risiko":
      return respond(waehleRisikoInRoom(code, meId, Number(body.risiko)));
    case "buzzer":
      return respond(
        buzzActivityRoom(code, meId, typeof body.teamId === "string" ? body.teamId : null),
      );
    case "buzzerWertung": {
      const outcome = body.outcome === "richtig" || body.outcome === "falsch" ? body.outcome : null;
      if (!outcome) return Response.json({ error: "Unbekannte Buzzer-Wertung." }, { status: 400 });
      return respond(buzzerWertungActivityRoom(code, meId, outcome));
    }
    case "joker":
      return respond(jokerActivityRoom(code, meId));
    case "fertig":
      return respond(finishBoardCardInRoom(code, meId));
    case "erraten":
      return respond(errateActivityRoom(code, meId, typeof body.termId === "string" ? body.termId : undefined));
    case "jury": {
      const vote = body.vote === "ok" || body.vote === "verstoss" ? body.vote : null;
      if (!vote) return Response.json({ error: "Unbekannte Stimme." }, { status: 400 });
      return respond(
        juryVoteActivityRoom(code, meId, vote, typeof body.termId === "string" ? body.termId : undefined),
      );
    }
    case "answer": {
      const outcome = body.outcome === "richtig" || body.outcome === "weiter" ? body.outcome : null;
      if (!outcome) return Response.json({ error: "Unbekannte Antwort." }, { status: 400 });
      return respond(
        answerActivityRoom(code, meId, outcome, typeof body.termId === "string" ? body.termId : undefined),
      );
    }
    case "testWeiter":
      return respond(testWeiterActivityRoom(code, meId));
    case "testLobby":
      return respond(testZurLobbyActivityRoom(code, meId));
    default:
      return Response.json({ error: "Unbekannte Aktion." }, { status: 400 });
  }
}
