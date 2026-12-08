import { getViewer } from "@/lib/auth";
import { viewRoom } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

/** JSON-Fallback, falls SSE im Netz blockiert wird. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";
  const viewer = audience === "play" ? await getViewer() : null;
  const viewerId =
    viewer?.kind === "family"
      ? `p:${viewer.personId}`
      : viewer?.kind === "guest"
        ? `g:${viewer.sessionId}`
        : null;
  const room = viewRoom(code, audience, viewerId);
  if (!room) return Response.json({ error: "Raum nicht gefunden" }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
