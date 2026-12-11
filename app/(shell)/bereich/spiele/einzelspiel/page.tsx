import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { familyMinigameTitle } from "@/lib/familieparty/minigames/framework";
import {
  formatStoredRecord,
  readFamilyRecords,
  readRecordsForPlayer,
} from "@/lib/familieparty/recordStore";
import { SOLO_GAMES } from "@/lib/familieparty/solo";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einzelspiel · HausBoard" };

/** Bibliothek: jedes Minispiel als große Kachel, ohne Partie und ohne Lobby. */
export default async function SoloLibraryPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : null;
  const own = playerId ? await readRecordsForPlayer(playerId) : {};
  const family = await readFamilyRecords();

  return (
    <DetailPage
      title="Einzelspiel"
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="hero">
        <p className="eyebrow">Bibliothek</p>
        <h1 className="hero__title">Einzelspiel</h1>
      </section>

      <div className="solo-library">
        {SOLO_GAMES.map((game) => {
          const personal = own[game.id];
          const familyRow = family[game.id];
          const line = personal
            ? formatStoredRecord(personal, true)
            : familyRow
              ? formatStoredRecord(familyRow)
              : null;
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
        <Link className="btn btn--quiet" href="/familieparty">
          Übung am TV
        </Link>
      </p>
    </DetailPage>
  );
}
