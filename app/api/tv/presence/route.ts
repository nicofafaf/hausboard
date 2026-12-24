import { getViewer } from "@/lib/auth";
import { areaForStage, tvNextAction, type TvPresence } from "@/lib/tv/presence";
import { readTvScreen } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

export interface TvPresenceResponse {
  presence: TvPresence;
  next: ReturnType<typeof tvNextAction>;
}

/** Leichtes Nachfragen fürs Handy: läuft der TV gerade und was ist die nächste Aktion? */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });

  const screen = await readTvScreen();
  const active = Boolean(screen?.online);
  const stage = screen?.stage ?? "";
  const presence: TvPresence = {
    active,
    stage,
    title: active ? screen?.title || "" : "",
    hint: active ? screen?.hint || "" : "",
    paused: active && screen?.paused === true,
    screenOn: screen?.screenOn !== false,
    area: active ? areaForStage(stage) : null,
  };
  const next = tvNextAction({
    active: presence.active,
    stage: presence.stage,
    paused: presence.paused,
    screenOn: presence.screenOn,
  });

  return Response.json(
    { presence, next } satisfies TvPresenceResponse,
    { headers: { "Cache-Control": "no-store" } },
  );
}
