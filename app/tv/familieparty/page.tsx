import { Icon, PrimaerKnopf } from "@/components/ui/hb";
import { BrandCorner } from "@/components/brand";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import TvPagePresence from "@/components/tv/TvPagePresence";
import FamiliePartyStage from "@/components/familieparty/stage/FamiliePartyStage";
import { runningRooms, getRoom } from "@/lib/games/runtime";
import { publicRoom } from "@/lib/games/engine";
import { creditPartyTaler } from "@/lib/familieparty/taler";
import { getViewer, requireTvPage } from "@/lib/auth";
import "./familieparty-tv.css";

export const dynamic = "force-dynamic";

/** FamilieParty am TV: laufende Runde als Bühne, sonst ruhiger Startbildschirm. */
export default async function TvFamiliePartyPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; debug?: string }>;
}) {
  await requireTvPage();
  const params = await searchParams;
  const requested = (params.code ?? "").replace(/\D/g, "").slice(0, 6);
  const room = requested ? getRoom(requested) : null;

  if (room && room.game === "familieparty") {
    await creditPartyTaler(room);
    const viewer = await getViewer();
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

  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;

  return (
    <>
      <TvPagePresence
        stage="spiele"
        title="FamilieParty"
        hint={running ? "Partie läuft" : "Startet am Handy"}
      />
      <main className="tvgate tvframe" aria-label="FamilieParty am TV">
      <TvFace topic="spiele" />
      <header className="tvgate__head tvframe__head">
        <p className="tvgate__mark">FamilieParty</p>
        <BrandCorner className="tvgate__brand" />
        <TvClock />
      </header>
      <section className="tvgate__body">
        <p className="tvgate__kicker">
          {running ? `Partie läuft · Code ${running.code}` : "Keine Partie"}
        </p>
        <h1 className="tvgate__title"><Icon name="trophy" size={44} variant="filled" /> 
          {running ? "Bühne bereit." : "Startet am Handy."}
        </h1>
        <p className="tvgate__text">
          {running
            ? "Die Runde läuft. Öffne die Bühne auf diesem Fernseher."
            : "Öffne FamilieParty am Handy. Die Runde erscheint hier, sobald sie läuft."}
        </p>
        <PrimaerKnopf
          className="tvgate__action"
          href={running ? `/tv/familieparty?code=${running.code}` : "/familieparty"}
        >
          <Icon name={running ? "play" : "gamepad"} size={28} variant="filled" />
          {running ? "Bühne öffnen" : "FamilieParty öffnen"}
        </PrimaerKnopf>
      </section>
      <footer className="tvgate__foot">FamilieParty · TV</footer>
      </main>
    </>
  );
}
