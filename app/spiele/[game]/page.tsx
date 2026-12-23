import Link from "next/link";
import { notFound } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import Welcome from "@/components/ui/Welcome";
import { createGameAction } from "@/lib/gameActions";
import { getViewer } from "@/lib/auth";
import { GAMES, isGameId } from "@/lib/games/types";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/** Ein Spiel als Detailseite: oben das Spiel, darunter die Aktionen, dann der Ablauf. */
export default async function GameInfoPage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game } = await params;
  if (!isGameId(game)) notFound();

  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const meta = GAMES[game];
  const guest = viewer.kind === "guest";

  return (
    <DetailPage
      title="Spiele"
      context={<p className="stage__day">{meta.title}</p>}
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      <section className="hero">
        <p className="eyebrow">
          Spiel · {meta.players} · {meta.duration}
        </p>
        <h1 className="hero__title">{meta.title}</h1>
        <p className="hero__meta">{meta.description}</p>
      </section>

      <div className="gamecard__actions">
        {guest ? (
          <p className="panel__hint">
            Gäste können mitspielen, aber keine Runde eröffnen. Frag nach dem Raumcode am TV.
          </p>
        ) : game === "familieparty" ? (
          <PrimaerKnopf href="/familieparty">
            <Icon name="gamepad" size={18} /> Modus und Dauer wählen
          </PrimaerKnopf>
        ) : (
          <form action={createGameAction}>
            <input type="hidden" name="game" value={game} />
            <PrimaerKnopf type="submit">
              <Icon name="play" size={18} /> Runde eröffnen
            </PrimaerKnopf>
          </form>
        )}
      </div>

      <Karte as="section">
        <h2 className="panel__title"><Icon name="list" size={20} /> Ablauf</h2>
        <ol className="gameflow">
          <li>Eine Person eröffnet die Runde am Handy.</li>
          <li>Der Raumcode steht am TV, alle anderen öffnen ihn am Handy.</li>
          <li>Lobby – dann startet die Gastgeber-Person die Runde.</li>
          <li>Auswertung am TV, „Nochmal“ am Handy.</li>
        </ol>
        <ul className="gamecard__rules">
          {meta.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Karte>
    </DetailPage>
  );
}
