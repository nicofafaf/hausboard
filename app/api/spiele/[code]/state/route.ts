import { getViewer } from "@/lib/auth";
import { getRoom, viewRoom } from "@/lib/games/runtime";
import { creditPartyTaler } from "@/lib/familieparty/taler";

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
  const raw = getRoom(code);
  if (raw?.game === "familieparty") await creditPartyTaler(raw);
  const room = viewRoom(code, audience, viewerId);
  if (!room) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
