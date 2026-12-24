import { getViewer } from "@/lib/auth";
import { inputFamiliePartyMinigame } from "@/lib/familieparty/logic";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { mutateRoom, viewRoom } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

/**
 * Der Schieber am Handy: nur „halten“ und „loslassen“.
 * Der Server setzt den Zeitstempel; die Handy-Anzeige kann den Pegel nicht bestimmen.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  if (viewer.kind === "family" && viewer.role === "TV") {
    return Response.json({ error: "Du hast keinen Zugang. Frag eine berechtigte Person." }, { status: 403 });
  }
  const viewerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;

  let action: unknown = null;
  try {
    const body = (await request.json()) as { action?: unknown };
    action = body.action;
  } catch {
    return Response.json({ error: "Der Auftrag fehlt. Lade die Seite neu." }, { status: 400 });
  }
  if (action !== "hold" && action !== "release") {
    return Response.json({ error: "Die Aktion ist unbekannt. Halte oder lasse los." }, { status: 400 });
  }

  const updated = mutateRoom(code, (room) => {
    if (room.game !== "familieparty" || room.minigame?.gameId !== "schleuse-horkheim") return room;
    try {
      return inputFamiliePartyMinigame(room, viewerId, { kind: action }, Date.now());
    } catch {
      return room;
    }
  });
  if (!updated) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });

  const published = viewRoom(code, "play", viewerId);
  const familieparty = (published as { familieparty?: PublicFamiliePartyState | null } | null)?.familieparty ?? null;
  return Response.json(
    {
      ok: true,
      sluice: familieparty?.minigame?.phone?.sluice ?? null,
      status: familieparty?.minigame?.status ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
