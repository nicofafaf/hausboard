import { getTvPageViewer } from "@/lib/auth";
import { controlLobby } from "@/lib/lobby/service";
import { ladeEigeneActivityTerms } from "@/lib/activity/eigene";
import { setEigeneActivityTerms } from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/**
 * Der TV hat die Leitung: Runden, Zugzeit, Start, Ende, Trennen, Schließen.
 * Jede Aktion ist an den Fernseher gebunden, der die Lobby geöffnet hat.
 */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher leitet die Lobby." }, { status: 403, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    action?: unknown;
    rounds?: unknown;
    spielzeit?: unknown;
    turnMs?: unknown;
    device?: unknown;
    teamId?: unknown;
    teamCount?: unknown;
    player?: unknown;
    name?: unknown;
    role?: unknown;
    outcome?: unknown;
    modus?: unknown;
    zaehlung?: unknown;
    offenRunden?: unknown;
    pauseAufloesung?: unknown;
    party?: unknown;
    testAction?: unknown;
  } | null;
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 4) : "";
  const action = typeof body?.action === "string" ? body.action : "";
  if (!code || !action) {
    return Response.json({ error: "Die Anfrage ist unvollständig." }, { status: 400, headers: NO_STORE });
  }
  // W5 P2: eigene Activity-Begriffe der Familie vor dem Start in die Runde geben.
  if (action === "start" || action === "nochmal") {
    try {
      setEigeneActivityTerms(await ladeEigeneActivityTerms());
    } catch {
      // Ohne eigene Begriffe läuft die Partie mit der Bibliothek.
    }
  }
  const result = controlLobby({
    tvId: viewer.personId,
    code,
    action,
    rounds: body?.rounds,
    spielzeit: body?.spielzeit,
    turnMs: body?.turnMs,
    device: body?.device,
    teamId: body?.teamId,
    teamCount: body?.teamCount,
    player: body?.player,
    name: body?.name,
    role: body?.role,
    outcome: body?.outcome,
    modus: body?.modus,
    zaehlung: body?.zaehlung,
    offenRunden: body?.offenRunden,
    pauseAufloesung: body?.pauseAufloesung,
    party: body?.party,
    testAction: body?.testAction,
  });
  return Response.json(result, { status: result.ok ? 200 : 409, headers: NO_STORE });
}
