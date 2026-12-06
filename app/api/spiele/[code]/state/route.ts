import { viewRoom } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

/** JSON-Fallback, falls SSE im Netz blockiert wird. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";
  const room = viewRoom(code, audience);
  if (!room) return Response.json({ error: "Raum nicht gefunden" }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
