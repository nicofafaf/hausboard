import { redirect } from "next/navigation";
import FamiliePartyStage from "@/components/familieparty/stage/FamiliePartyStage";
import { getViewer } from "@/lib/auth";
import { publicRoom } from "@/lib/games/engine";
import { getRoom } from "@/lib/games/runtime";
import { creditPartyTaler } from "@/lib/familieparty/taler";

export const dynamic = "force-dynamic";

export default async function FamiliePartyStageTvPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; debug?: string }>;
}) {
  const viewer = await getViewer();
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code.replace(/\D/g, "").slice(0, 6) : "";
  if (!code) redirect("/familieparty/spiel");
  const room = getRoom(code);
  if (!room || room.game !== "familieparty") redirect("/familieparty/spiel");
  await creditPartyTaler(room);

  return (
    <FamiliePartyStage
      viewerName={viewer ? (viewer.kind === "family" ? viewer.name : "Gast") : null}
      viewerGuest={viewer?.kind === "guest"}
      viewerId={viewer && viewer.kind === "family" ? `p:${viewer.personId}` : null}
      view="tv"
      initialCode={room.code}
      initialRoom={publicRoom(room, "tv")}
    />
  );
}
