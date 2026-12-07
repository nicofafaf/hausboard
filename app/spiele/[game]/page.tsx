import Link from "next/link";
import { notFound } from "next/navigation";
import Welcome from "@/components/Welcome";
import { createGameAction } from "@/lib/gameActions";
import { getViewer } from "@/lib/auth";
import { GAMES, isGameId } from "@/lib/games/types";

export const dynamic = "force-dynamic";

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
    <div className="page">
      <section className="hero">
        <p className="eyebrow">
          Spiel · {meta.players} · {meta.duration}
        </p>
        <h1 className="hero__title">{meta.title}</h1>
        <p className="hero__meta">{meta.description}</p>
      </section>

      <section className="panel">
        <h2 className="panel__title">Ablauf</h2>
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
      </section>

      <div className="gamecard__actions">
        {guest ? (
          <p className="panel__hint">
            Gäste können mitspielen, aber keine Runde eröffnen. Frag nach dem Raumcode am TV.
          </p>
        ) : game === "hausrallye" && viewer.role !== "ADMIN" ? (
          <p className="panel__hint">
            Die Hausrallye eröffnet die Verwaltung. Du kannst mit dem Code am TV beitreten.
          </p>
        ) : game === "familieparty" ? (
          <Link className="btn" href="/familieparty">
            Modus und Dauer wählen
          </Link>
        ) : (
          <form action={createGameAction}>
            <input type="hidden" name="game" value={game} />
            <button type="submit" className="btn">
              Runde eröffnen
            </button>
          </form>
        )}
        <Link className="btn btn--quiet" href="/bereich/spiele">
          Zurück zum Hub
        </Link>
      </div>
    </div>
  );
}
