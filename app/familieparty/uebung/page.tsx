import type { Metadata } from "next";
import PracticeRoom from "@/components/games/familieparty/FamiliePartyPractice";
import { PRACTICE_GAMES, practiceGame } from "@/lib/games/familieparty/practice";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "FamilieParty · Übungsmodus" };

/**
 * Übungsbibliothek und eigener Übungsraum. Kein Login, kein Raumcode, keine
 * Partie: Die fünf Flaggschiffe lassen sich hier beliebig oft ausprobieren.
 */
export default async function FamiliePartyPracticePage({
  searchParams,
}: {
  searchParams: Promise<{ spiel?: string; ansicht?: string; person?: string }>;
}) {
  const params = await searchParams;
  const game = practiceGame(params.spiel);
  const view = params.ansicht === "pad" ? "pad" : "tv";
  const playerId = params.person?.trim() || null;
  const chosen = Boolean(params.spiel);

  if (!chosen) {
    return (
      <main className="fp-practice fp-practice--library">
        <header className="fp-practice__head">
          <div>
            <p className="fp-practice__kicker">FamilieParty · Übungsmodus</p>
            <h1>Erst üben, dann spielen</h1>
            <p>
              Fünf Spiele, ein eigener Raum, kein Einsatz. Öffne ein Spiel am TV zur Erklärung oder
              am Handy zum Ausprobieren. Der Merker bleibt auf diesem Gerät.
            </p>
          </div>
        </header>
        <ul className="fp-practice__library">
          {PRACTICE_GAMES.map((entry) => (
            <li key={entry.id}>
              <h2>{entry.title}</h2>
              <p>{entry.description}</p>
              <div>
                <a className="btn btn--quiet" href={`/familieparty/uebung?spiel=${entry.id}&ansicht=tv`}>
                  TV-Ansicht
                </a>
                <a className="btn" href={`/familieparty/uebung?spiel=${entry.id}&ansicht=pad`}>
                  Am Handy üben
                </a>
              </div>
            </li>
          ))}
        </ul>
        <footer className="fp-practice__foot">
          <a href="/familieparty">Zurück zu FamilieParty</a>
          <span>Kein Einsatz · keine Taler · keine Wertung · kein Einfluss auf die Partie</span>
        </footer>
      </main>
    );
  }

  return <PracticeRoom gameId={game.id} initialView={view} playerId={playerId} />;
}
