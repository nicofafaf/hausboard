import { getViewer } from "@/lib/auth";
import { parseRemoteCommand, type RemoteIdentity } from "@/lib/tv/remote";
import { executeRemoteCommand, readRemotePoll, readRemoteTaskPage } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/** Dieselbe Kennung, die auch die Seite /fernbedienung benutzt. */
function identityOf(viewer: NonNullable<Awaited<ReturnType<typeof getViewer>>>): RemoteIdentity {
  if (viewer.kind === "family") {
    return { personId: viewer.personId, name: viewer.name, role: viewer.role };
  }
  return { personId: null, name: "Gast", role: "GUEST" };
}

/**
 * Das Handy fragt den Stand ab: Vorschau vom TV, Auswahl, Rechte.
 * Mit ?view=tasks liefert dieselbe Route eine Seite der Aufgabenliste
 * (Suche, Person, Raum, Umfang, Offset). Die kleine Stand-Antwort bleibt
 * dadurch frei von Aufgaben.
 */
export async function GET(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  const identity = identityOf(viewer);
  const url = new URL(request.url);
  if (url.searchParams.get("view") === "tasks") {
    const outcome = await readRemoteTaskPage(identity, {
      q: url.searchParams.get("q"),
      person: url.searchParams.get("person"),
      area: url.searchParams.get("area"),
      scope: url.searchParams.get("scope"),
      offset: url.searchParams.get("offset"),
      limit: url.searchParams.get("limit"),
    });
    if (!outcome.ok) {
      return Response.json({ error: outcome.error }, { status: outcome.status, headers: { "Cache-Control": "no-store" } });
    }
    return Response.json(outcome.page, { headers: { "Cache-Control": "no-store" } });
  }
  const poll = await readRemotePoll(identity);
  return Response.json(poll, { headers: { "Cache-Control": "no-store" } });
}

/** Das Handy schickt genau einen Befehl. Rechte und Kopplung prüft der Server. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { command?: unknown } | null;
  const command = parseRemoteCommand(body?.command);
  if (!command) return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });

  const outcome = await executeRemoteCommand(identityOf(viewer), command);
  if (!outcome.ok) {
    const error =
      outcome.reason === "controller"
        ? `${outcome.controllerName} steuert gerade.`
        : outcome.reason === "locked"
          ? "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben."
          : "Dieses Handy ist nicht mit dem TV gekoppelt.";
    return Response.json(
      {
        error,
        reason: outcome.reason,
        controllerName: outcome.reason === "controller" ? outcome.controllerName : null,
      },
      { status: outcome.status },
    );
  }
  return Response.json(
    { ok: true, state: outcome.state, controllerName: outcome.controllerName },
    { headers: { "Cache-Control": "no-store" } },
  );
}
