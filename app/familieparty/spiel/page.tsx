import FamiliePartyStage from "@/components/familieparty/stage/FamiliePartyStage";
import { getViewer } from "@/lib/auth";
import { publicRoom } from "@/lib/games/engine";
import { getRoom } from "@/lib/games/runtime";
import { creditPartyTaler } from "@/lib/familieparty/taler";

export const dynamic = "force-dynamic";

export default async function FamiliePartyStagePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; szene?: string }>;
}) {
  const viewer = await getViewer();
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code.replace(/\D/g, "").slice(0, 6) : "";
  const room = code ? getRoom(code) : null;
  if (room?.game === "familieparty") await creditPartyTaler(room);
  const viewerId = viewer && viewer.kind === "family" ? `p:${viewer.personId}` : null;
  const initialRoom =
    room?.game === "familieparty"
      ? publicRoom(room, "play", Date.now(), viewerId)
      : null;

  return (
    <FamiliePartyStage
      viewerName={viewer ? (viewer.kind === "family" ? viewer.name : "Gast") : null}
      viewerGuest={viewer?.kind === "guest"}
      viewerId={viewerId}
      view="play"
      initialCode={initialRoom ? room?.code ?? null : null}
      initialRoom={initialRoom}
    />
  );
}
