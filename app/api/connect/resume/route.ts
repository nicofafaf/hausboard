import { getViewer } from "@/lib/auth";
import { CONNECT_TOKEN_HEADER } from "@/lib/connect/code";
import { resolveBinding } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

/**
 * Rückkehr in eine laufende Lobby: Das Handy legt sein gemerktes Token vor
 * und bekommt entweder das Ziel oder die ruhige Nachricht, dass die Lobby
 * beendet ist. Ohne Anmeldung gibt es nichts zurück – dann bleibt der Code.
 */
export async function POST(request: Request) {
  const headerToken = request.headers.get(CONNECT_TOKEN_HEADER);
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = headerToken || (typeof body?.token === "string" ? body.token : null);
  const viewer = await getViewer();
  if (!viewer || !token) {
    return Response.json(
      { state: viewer ? "none" : "unauthenticated" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const state = await resolveBinding(token, viewer);
  if (state.state === "bound") {
    return Response.json(
      {
        state: "bound",
        href: state.href,
        title: state.title,
        kind: state.kind,
        role: state.role,
        name: state.binding.name,
        roomCode: state.roomCode,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (state.state === "ended") {
    return Response.json(
      { state: "ended", reason: state.reason },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json({ state: "none" }, { headers: { "Cache-Control": "no-store" } });
}
