import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { familyMinigameTitle } from "@/lib/familieparty/minigames/framework";
import { readRecordsForPlayer } from "@/lib/familieparty/recordStore";
import { SOLO_GAMES } from "@/lib/familieparty/solo";
import { soloPoints } from "@/lib/familieparty/soloPoints";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einzelspiel · HausBoard" };

/** Bibliothek: jedes Minispiel als große Kachel, ohne Partie und ohne Lobby. */
export default async function SoloLibraryPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : null;
  const own = playerId ? await readRecordsForPlayer(playerId) : {};

  return (
    <DetailPage
      title="Einzelspiel"
      icon="gamepad"
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="hero">
        <p className="eyebrow">Bibliothek</p>
        <h1 className="hero__title"><Icon name="gamepad" size={28} /> Einzelspiel</h1>
      </section>

      <div className="solo-library">
        {SOLO_GAMES.map((game) => {
          const personal = own[game.id];
          const line = personal ? `Bestwert: ${soloPoints(game.id, personal.value)} Punkte` : null;
          return (
            <Link key={game.id} className="solo-tile" href={`/bereich/spiele/einzelspiel/${game.id}`}>
              <img className="solo-tile__image" src={game.image} alt={game.alt} width={640} height={400} loading="lazy" />
              <span className="solo-tile__scrim" aria-hidden />
              <span className="solo-tile__body">
                <strong className="solo-tile__title">{familyMinigameTitle(game.id)}</strong>
                {line ? <span className="solo-tile__record">{line}</span> : null}
              </span>
            </Link>
          );
        })}
      </div>

      <p className="solo-library__tv">
        <SekundaerKnopf href="/familieparty">
          <Icon name="tv" size={18} /> Übung am TV
        </SekundaerKnopf>
      </p>
    </DetailPage>
  );
}
