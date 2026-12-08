import Link from "next/link";
import AreaPage from "@/components/shell/AreaPage";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { createGameAction } from "@/lib/gameActions";
import { eveningAction, gameCards, gameCatalog } from "@/lib/shell/games";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

/**
 * Spiele als Konsolen-Bereich: der echte Katalog, der Weg in Partymodus,
 * Kartentisch und Solo-Runde – und der Spielabend als eine Hauptaktion.
 */
export default async function GamesAreaPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest";
  const games = gameCatalog();
  const action = eveningAction();

  return (
    <AreaPage
      content={{
        title: "Spiele",
        sentence:
          "Der Abend am Fernseher: Runde eröffnen, Handys als Controller – die Spielpunkte bleiben im Spiel.",
        cards: gameCards(),
        action: { label: action.label, hint: action.hint, href: "/bereich/spiele" },
      }}
      stage={
        <div className="games">
          <ul className="games__list" aria-label="Spiele im Katalog">
            {games.map((game) => (
              <li key={game.id} className="games__item">
                <span className="games__name">{game.title}</span>
                <span className="games__meta">
                  {game.players} · {game.duration}
                </span>
                <span className="games__start">{game.start}</span>
              </li>
            ))}
          </ul>
          <Link className="areapage__action games__practice" href="/familieparty/uebung">
            Übungsmodus
            <small>Schleusen-Wärter, Glocken-Takt, Bass-Takt, Blitzduell und Blind-Stopp ohne Einsatz üben</small>
          </Link>
        </div>
      }
      action={
        guest ? (
          <Link className="areapage__action" href="/spiele/beitreten">
            Mit Code beitreten
            <small>Der Code steht am TV</small>
          </Link>
        ) : (
          <form action={createGameAction} className="areapage__form">
            <input type="hidden" name="game" value={action.game} />
            <button type="submit" className="areapage__action">
              {action.label}
              <small>{action.hint}</small>
            </button>
          </form>
        )
      }
    />
  );
}
