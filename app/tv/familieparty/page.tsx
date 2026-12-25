import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvFamiliePartyStart, { type FamiliePartyKarte } from "@/components/tv/TvFamiliePartyStart";
import FamiliePartyStage from "@/components/familieparty/stage/FamiliePartyStage";
import { runningRooms, getRoom } from "@/lib/games/runtime";
import { publicRoom } from "@/lib/games/engine";
import { creditPartyTaler } from "@/lib/familieparty/taler";
import { brettTiles, type BrettTile } from "@/lib/familieparty/brettTiles";
import { familyMinigameCatalog } from "@/lib/familieparty/minigames/framework";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer, getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "FamilieParty · TV · HausBoard" };

/** FamilieParty am TV: laufende Runde als Bühne, sonst Keyart mit den vorhandenen Einträgen. */
export default async function TvFamiliePartyPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; debug?: string }>;
}) {
  const tvViewer = await getTvPageViewer();
  if (!tvViewer) redirect("/tv");
  if (!canSeeTv(tvViewer)) forbidden();

  const params = await searchParams;
  const requested = (params.code ?? "").replace(/\D/g, "").slice(0, 6);
  const requestedRoom = requested ? getRoom(requested) : null;

  if (requestedRoom && requestedRoom.game === "familieparty") {
    await creditPartyTaler(requestedRoom);
    const viewer = await getViewer();
    return (
      <FamiliePartyStage
        viewerName={viewer ? (viewer.kind === "family" ? viewer.name : "Gast") : null}
        viewerGuest={viewer?.kind === "guest"}
        viewerId={viewer && viewer.kind === "family" ? `p:${viewer.personId}` : null}
        view="tv"
        initialCode={requestedRoom.code}
        initialRoom={publicRoom(requestedRoom, "tv")}
      />
    );
  }

  const now = Date.now();
  const running = runningRooms(now, "familieparty")[0] ?? null;
  const runningRoom = running ? getRoom(running.code) : null;
  const active =
    running && runningRoom && runningRoom.phase !== "lobby" && !runningRoom.finished ? running : null;
  const spieler = active && runningRoom ? runningRoom.players.length : 0;

  const status = active
    ? `FamilieParty läuft · Runde ${active.round} von ${active.totalRounds}.`
    : "Gerade spielt niemand.";
  // Das ruhige Feld zeigt die wichtigste Zahl: die Spieler der laufenden Runde.
  const feld = active ? `${spieler} Spieler` : "Keine Partie";

  // Die vorhandenen Einträge der Seite: Name und Zustand kommen aus brettTiles.
  const tiles = brettTiles({
    running:
      active && runningRoom
        ? { code: active.code, round: active.round, phase: runningRoom.phase }
        : null,
    minigameCount: familyMinigameCatalog().length,
  });

  const hrefs: Record<BrettTile["id"], string> = {
    partie: active ? `/tv/familieparty?code=${active.code}` : "/familieparty#fp-start",
    uebung: "/familieparty#fp-uebung",
    sofort: "/familieparty/spiel/sofort",
    wo: "/wo-liegt-was",
  };

  const karten: FamiliePartyKarte[] = tiles.map((tile) => ({
    slug: tile.id,
    titel: tile.name,
    zustand: tile.state,
    href: hrefs[tile.id],
    symbol: tile.id,
  }));

  return (
    <>
      <TvPagePresence
        stage="spiele"
        title="FamilieParty"
        hint={active ? "Partie läuft" : "Startet am Handy"}
      />
      <TvFamiliePartyStart titel="FamilieParty" status={status} feld={feld} karten={karten} />
    </>
  );
}
