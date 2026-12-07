import Link from "next/link";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { joinPartyAction, openPartyAction } from "@/lib/party/actions";
import { MAX_PLAYERS, REJOIN_MS, ROUNDS, START_COINS, TURN_MS } from "@/lib/party/game";

export const dynamic = "force-dynamic";

export const metadata = { title: "Partymodus · HausBoard" };

export default async function PartyPage({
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
      <section className="hero">
        <p className="eyebrow">Partymodus · Heilbronner Land</p>
        <h1 className="hero__title">Ein Abend, 44 Felder, ein Fernseher</h1>
        <p className="hero__meta">
          Zwei bis acht Plätze, {ROUNDS} Runden, {START_COINS} Münzen zum Start. Das Handy würfelt,
          der TV zeigt das Brett. Nach {Math.round(TURN_MS / 1000)} Sekunden würfelt der Server für
          wen er will.
        </p>
      </section>

      {fehler ? (
        <p className="panel__hint" role="status">
          {fehler === "gast"
            ? "Gäste spielen mit, eröffnen aber keine Partie. Frag nach dem Code am TV."
            : "Diese Partie gibt es nicht mehr."}
        </p>
      ) : null}

      <section className="panel">
        <h2 className="panel__title">Partie eröffnen</h2>
        <p className="panel__hint">
          Bis zu {MAX_PLAYERS} Plätze. Acht Spieler sind zwei Teams von vier – in dieser Fassung
          nur als Schalter vorbereitet.
        </p>
        {guest ? (
          <p className="panel__hint">Gäste kommen mit dem Code herein, der am TV steht.</p>
        ) : (
          <form action={openPartyAction}>
            <button type="submit" className="btn">
              Partie aufmachen
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">Mit Code einsteigen</h2>
        <form action={joinPartyAction} className="partyjoin">
          <input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            placeholder="0000"
            aria-label="Partiecode"
            required
          />
          <button type="submit" className="btn btn--quiet">
            Platz nehmen
          </button>
        </form>
        <p className="panel__hint">
          Der Platz bleibt {Math.round(REJOIN_MS / 1000)} Sekunden reserviert, wenn die Verbindung
          abreißt.
        </p>
      </section>

      <section className="panel">
        <h2 className="panel__title">Das Brett</h2>
        <p className="panel__hint">
          Vier Abschnitte: Neckarsulm, Neckar &amp; Schleuse, Weinberge und Heilbronn. Je ein
          Sternfeld und ein Shop, zwei Abkürzungen, zwei Sackgassen, zwei Kreuzungen.
        </p>
      </section>

      <p className="panel__hint">
        <Link href="/bereich/spiele">Zurück zu den Spielen</Link>
      </p>
    </div>
  );
}
