import Link from "next/link";
import PartyHand from "@/components/party/PartyHand";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { partyHand } from "@/lib/party/game";
import { startPartyAction } from "@/lib/party/actions";
import { getParty, joinPartyByCode } from "@/lib/party/runtime";
import { loadPerson } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function PartyTablePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const party = getParty(code);
  if (!party) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Partymodus</p>
          <h1 className="hero__title">Partie beendet</h1>
          <p className="hero__meta">Diese Partie gibt es nicht mehr. Partien verschwinden nach zwei Stunden ohne Bewegung.</p>
        </section>
        <Link className="btn" href="/party">
          Neue Partie aufmachen
        </Link>
      </div>
    );
  }

  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const seatId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const person = viewer.kind === "family" ? await loadPerson(viewer.personId) : null;

  if (!party.players.some((player) => player.id === seatId) && party.phase === "lobby") {
    try {
      joinPartyByCode(code, {
        id: seatId,
        name: viewer.kind === "family" ? viewer.name : "Gast",
        avatarSeed: person?.avatarSeed ?? null,
      });
    } catch {
      // Partie voll – unten steht der Hinweis.
    }
  }

  const current = getParty(code);
  const me = current?.players.find((player) => player.id === seatId) ?? null;

  if (!current) {
    return (
      <div className="page">
        <section className="hero">
          <h1 className="hero__title">Partie beendet</h1>
        </section>
        <Link className="btn" href="/party">
          Zurück
        </Link>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Partymodus {code}</p>
          <h1 className="hero__title">Kein Platz frei</h1>
          <p className="hero__meta">
            An dieser Partie sitzen schon acht Personen, oder sie läuft bereits. Beim nächsten Abend
            ist wieder Platz.
          </p>
        </section>
        <Link className="btn" href="/party">
          Zurück
        </Link>
      </div>
    );
  }

  const hand = partyHand(current, seatId);
  const host = current.players[0]?.id === seatId;

  return (
    <div className="page page--game">
      {current.phase === "lobby" ? (
        <section className="panel">
          <h2 className="panel__title">Wartezimmer</h2>
          <p className="panel__hint">
            {current.players.length} von 8 Plätzen besetzt. Sobald alle da sind, startet die
            gastgebende Person.
          </p>
          {host ? (
            <form action={startPartyAction}>
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn" disabled={current.players.length < 2}>
                Partie starten
              </button>
            </form>
          ) : (
            <p className="panel__hint">Es startet, wer die Partie aufgemacht hat.</p>
          )}
          {current.players.length < 2 ? (
            <p className="panel__hint">Code {code} am TV zeigen – dann fehlt nur noch eine Person.</p>
          ) : null}
        </section>
      ) : null}

      {current.phase === "abend" ? (
        <section className="panel">
          <h2 className="panel__title">Acht Runden gespielt</h2>
          <p className="panel__hint">Der Abend ist vorbei. Der TV zeigt weiter das Brett und wer den Stern hat.</p>
        </section>
      ) : null}

      <PartyHand code={code} initial={hand} />

      <p className="panel__hint">
        <Link href={`/party/${code}/tv`}>TV-Ansicht öffnen</Link>
      </p>
    </div>
  );
}
