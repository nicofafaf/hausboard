import { getTvPageViewer } from "@/lib/auth";
import { parseRemoteCommand } from "@/lib/tv/remote";
import { executeLocalTvCommand } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["dpad", "ok", "back", "home", "area", "pause"]);

/**
 * Physische Pfeiltasten am TV: der TV bewegt Auswahl und öffnet Bereiche mit
 * demselben Zustand wie die Handy-Fernbedienung. Gäste und Handys nicht.
 */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (viewer.kind !== "family" || viewer.role === "GUEST") {
    return Response.json({ error: "Nur am TV" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    command?: unknown;
    keepController?: unknown;
  } | null;
  const command = parseRemoteCommand(body?.command);
  if (!command || !ALLOWED.has(command.kind)) {
    return Response.json({ error: "Unbekannter Befehl" }, { status: 400 });
  }
  const state = await executeLocalTvCommand(command, Date.now(), {
    keepController: body?.keepController === true,
  });
  return Response.json({ ok: true, state }, { headers: { "Cache-Control": "no-store" } });
}
