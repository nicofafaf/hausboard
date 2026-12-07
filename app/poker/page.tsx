import Link from "next/link";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { BIG_BLIND, SMALL_BLIND, START_STACK } from "@/lib/cards/poker";
import { joinPokerAction, openPokerAction } from "@/lib/cards/pokerActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pokerabend · HausBoard" };

export default async function PokerPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const { fehler } = await searchParams;
  const guest = viewer.kind !== "family";

  return (
    <div className="page">
      <section className="hero hero--kulisse">
        <p className="eyebrow">Pokerabend · Fünf-Karten-Ziehpoker</p>
        <h1 className="hero__title">Chips ohne Geld, Bluffen ohne Gesicht</h1>
        <p className="hero__meta">
          Fünf Karten, einmal bis zu drei tauschen, eine Setzrunde, dann zeigen. {START_STACK} Chips
          zum Start, Blinds {SMALL_BLIND}/{BIG_BLIND}, kein All-in-Zwang und keine Uhr.
        </p>
      </section>

      {fehler ? (
        <p className="panel__hint" role="status">
          {fehler === "gast"
            ? "Gäste spielen mit, eröffnen aber keinen Tisch. Frag nach dem Code am TV."
            : "Diesen Tisch gibt es nicht mehr."}
        </p>
      ) : null}

      <section className="panel">
        <h2 className="panel__title">Tisch eröffnen</h2>
        <p className="panel__hint">Zwei bis sechs Plätze. Chips bleiben im Abend, nicht im Haushalt.</p>
        {guest ? (
          <p className="panel__hint">Gäste kommen mit dem Tischcode herein, der am TV steht.</p>
        ) : (
          <form action={openPokerAction}>
            <button type="submit" className="btn">
              Pokertisch aufmachen
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">Mit Code mitspielen</h2>
        <form action={joinPokerAction} className="joinform">
          <input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            placeholder="0000"
            aria-label="Tischcode"
            required
          />
          <button type="submit" className="btn btn--quiet">
            Platz nehmen
          </button>
        </form>
        <p className="panel__hint">Der Code steht am TV. Tische verschwinden nach zwei Stunden ohne Bewegung.</p>
      </section>

      <section className="panel">
        <h2 className="panel__title">So läuft eine Hand</h2>
        <ol className="regeln">
          <li>Jede Person bekommt fünf Karten; Small und Big Blind wandern automatisch weiter.</li>
          <li>Einmal tauschen: bis zu drei Karten, oder keine – dann „Tauschen“ drücken.</li>
          <li>Setzrunde: „Setzen“ legt den offenen Einsatz dazu, „Passen“ steigt aus.</li>
          <li>„Zeigen“ deckt auf: die Hände erscheinen der Reihe nach, die beste gewinnt den Topf.</li>
          <li>Bei Gleichstand wird geteilt. Wer bei 0 Chips ist, setzt aus und kauft danach 500 nach.</li>
        </ol>
      </section>

      <p className="panel__hint">
        <Link href="/karten">Zum Schwimmen-Tisch</Link>
      </p>
    </div>
  );
}
