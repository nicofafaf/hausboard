import { getViewer } from "@/lib/auth";
import { mutateRoom, viewRoom } from "@/lib/games/runtime";
import { rallyeMinigameInput } from "@/lib/games/engine";
import { spielabendEingabe } from "@/lib/games/spielabend/logic";
import type { MinigameInput } from "@/lib/games/rallye/minigames/framework";

export const dynamic = "force-dynamic";

/**
 * Eingabe eines Minispiels. Der Client schickt nur, was gedrückt wurde –
 * Zeitpunkt, Zählung, Rate-Limit und Punkte entstehen ausschließlich hier.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });

  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;

  let body: { kind?: string; value?: number } = {};
  try {
    body = (await request.json()) as { kind?: string; value?: number };
  } catch {
    return Response.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }

  const kind = body.kind;
  const input: MinigameInput | null =
    kind === "tap"
      ? { kind: "tap" }
      : kind === "left"
        ? { kind: "left" }
        : kind === "right"
          ? { kind: "right" }
          : kind === "tilt"
            ? { kind: "tilt", value: Number(body.value ?? 0) }
            : kind === "stop"
              ? { kind: "stop" }
              : kind === "schaetzung"
                ? { kind: "schaetzung", value: Number(body.value ?? Number.NaN) }
                : kind === "farbe"
                  ? { kind: "farbe", value: Number(body.value ?? Number.NaN) }
                  : null;
  if (!input) return Response.json({ error: "Unbekannte Eingabe" }, { status: 400 });

  let accepted = false;
  mutateRoom(code, (room) => {
    try {
      if (room.game === "rallye") {
        const next = rallyeMinigameInput(room, playerId, input, Date.now());
        accepted = true;
        return next;
      }
      if (room.game === "spielabend") {
        const next = spielabendEingabe(room, playerId, input, Date.now());
        accepted = true;
        return next;
      }
      return room;
    } catch {
      return room;
    }
  });

  const view = viewRoom(code, "play");
  const source =
    view?.rallye?.minigame ??
    view?.spielabend?.minigame ??
    view?.spielabend?.rallye?.minigame ??
    null;
  const mine = source?.players.find((row) => row.playerId === playerId) ?? null;
  return Response.json(
    { accepted, score: mine?.score ?? 0, label: mine?.label ?? "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
