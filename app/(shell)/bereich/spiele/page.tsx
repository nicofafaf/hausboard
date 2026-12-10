import Link from "next/link";
import AreaPage from "@/components/shell/AreaPage";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { createFamiliePartyAction, createGameAction } from "@/lib/gameActions";
import { gameCards, gameCatalog, mainAction } from "@/lib/shell/games";
import { familyMinigameCatalog } from "@/lib/familieparty/minigames/framework";
import { gameRecordSummary } from "@/lib/familieparty/records";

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
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : null;
  const games = gameCatalog();
  const practiceCatalog = familyMinigameCatalog();
  const action = mainAction();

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
          <JoinCodeForm />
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
          <form action={createFamiliePartyAction} className="areapage__form games__practice">
            <input type="hidden" name="mode" value="family" />
            <input type="hidden" name="duration" value="20" />
            <input type="hidden" name="players" value="4" />
            <button type="submit" className="areapage__action">
              Gemeinsame Übungsrunde
              <small>
                Gleicher Raum, gleiche Bühne wie eine Lobby. Beim Minispiel „Üben“ wählen – ohne
                Wetten, Taler oder Rekord.
              </small>
            </button>
          </form>
          <Link className="areapage__action games__pin" href="/spiele/woliegtwas">
            Wo liegt was? · Partie im Raum
            <small>TV und Handys per Code verbunden – zwei Orte, Fahnen, Fluglinie und Goldring.</small>
          </Link>
          <Link className="areapage__action games__pin" href="/wo-liegt-was?orte=5">
            Wo liegt was? · Einzelspiel
            <small>Am selben Gerät, fünf Orte, rund 2:10 Minuten – ohne Raum und ohne Taler.</small>
          </Link>
          <section className="fp-records" aria-label="Familienrekorde">
            <h3>Rekordbuch</h3>
            <ul>
              {practiceCatalog.map((entry) => {
                const summary = gameRecordSummary(entry.id, playerId);
                return (
                  <li key={entry.id}>
                    <strong>{entry.title}</strong>
                    <span>{summary.family ?? "noch kein Rekord"}</span>
                    {summary.personal ? <small>{summary.personal}</small> : null}
                  </li>
                );
              })}
            </ul>
          </section>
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
