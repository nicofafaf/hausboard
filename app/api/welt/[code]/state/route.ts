import { getViewer } from "@/lib/auth";
import { touchWeltPlayer, viewWelt } from "@/lib/spielewelt/runtime";

export const dynamic = "force-dynamic";

/** JSON-Fallback und Lebenszeichen: hält die eigene Person „online“. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const url = new URL(request.url);
  const audience = url.searchParams.get("view") === "tv" ? "tv" : "play";

  const viewer = await getViewer();
  const meId =
    viewer === null
      ? null
      : viewer.kind === "family"
        ? `p:${viewer.personId}`
        : `g:${viewer.sessionId}`;
  if (meId) touchWeltPlayer(code, meId);

  const room = viewWelt(code, audience, meId);
  if (!room) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
