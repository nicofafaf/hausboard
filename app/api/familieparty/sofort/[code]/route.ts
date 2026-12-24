import { getViewer } from "@/lib/auth";
import { getSofort, publicSofort } from "@/lib/familieparty/sofort";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const view = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";
  const room = getSofort(code.replace(/\D/g, "").slice(0, 6));
  if (!room) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  const viewer = view === "play" ? await getViewer() : null;
  const viewerId = viewer
    ? viewer.kind === "family"
      ? `p:${viewer.personId}`
      : `g:${viewer.sessionId}`
    : null;
  if (view === "play" && !viewerId) {
    return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  return Response.json(publicSofort(room, view, viewerId), {
    headers: { "Cache-Control": "no-store" },
  });
}
