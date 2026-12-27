import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import RoomTv from "@/components/spiele/RoomTv";
import TvConnectStrip from "@/components/connect/TvConnectStrip";
import { publicRoom } from "@/lib/games/engine";
import { getRoom } from "@/lib/games/runtime";
import { isGameId } from "@/lib/games/types";

export const dynamic = "force-dynamic";

/** Öffentliche Anzeige: lesbar ohne Anmeldung, nur der Spielstand. */
export default async function RoomTvPage({
  params,
  searchParams,
}: {
  params: Promise<{ game: string; code: string }>;
  searchParams: Promise<{ debug?: string }>;
}) {
  const { game, code } = await params;
  const debug = (await searchParams).debug === "1";
  if (!isGameId(game)) notFound();

  const room = getRoom(code);
  if (!room) {
    return (
      <main className="game-tv">
        <h1 className="game-tv__title">Raum beendet</h1>
        <p className="game-tv__hint">
          <Link href="/bereich/spiele">Neue Runde im Spiele-Hub</Link>
        </p>
      </main>
    );
  }
  if (room.game !== game) redirect(`/spiele/${room.game}/${code}/tv`);

  return (
    <>
      <RoomTv code={code} initial={publicRoom(room, "tv")} debug={debug} />
      <TvConnectStrip context="spiel" roomCode={code} game={game} />
    </>
  );
}
