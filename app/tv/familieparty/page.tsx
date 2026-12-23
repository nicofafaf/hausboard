import { Icon, PrimaerKnopf } from "@/components/ui/hb";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { runningRooms } from "@/lib/games/runtime";
import { requireTvPage } from "@/lib/auth";
import "./familieparty-tv.css";

export const dynamic = "force-dynamic";

/** FamilieParty am TV: laufende Runde oder ein ruhiger Startbildschirm. */
export default async function TvFamiliePartyPage() {
  await requireTvPage();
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
        <p className="tvgate__hint">HausBoard</p>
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
            ? "Die Runde läuft. Öffnet die Bühne auf diesem Fernseher."
            : "Öffnet FamilieParty auf dem Handy. Die Runde erscheint hier, sobald sie läuft."}
        </p>
        <PrimaerKnopf
          className="tvgate__action"
          href={running ? `/familieparty/spiel/tv?code=${running.code}` : "/familieparty"}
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
