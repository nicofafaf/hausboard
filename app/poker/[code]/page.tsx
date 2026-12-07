import Link from "next/link";
import PokerHand from "@/components/cards/PokerHand";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { pokerHand } from "@/lib/cards/poker";
import {
  dealPokerAction,
  finishPokerAction,
  nextHandAction,
} from "@/lib/cards/pokerActions";
import { getPoker, joinPoker } from "@/lib/cards/pokerRuntime";
import { loadPerson } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function PokerTablePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const table = getPoker(code);
  if (!table) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Pokerabend</p>
          <h1 className="hero__title">Tisch beendet</h1>
          <p className="hero__meta">Diesen Tisch gibt es nicht mehr. Tische verschwinden nach zwei Stunden ohne Bewegung.</p>
        </section>
        <Link className="btn" href="/poker">
          Neuen Tisch aufmachen
        </Link>
      </div>
    );
  }

  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const seatId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const person = viewer.kind === "family" ? await loadPerson(viewer.personId) : null;

  if (!table.players.some((player) => player.id === seatId) && table.phase === "geben") {
    try {
      joinPoker(code, {
        id: seatId,
        name: viewer.kind === "family" ? viewer.name : "Gast",
        avatarSeed: person?.avatarSeed ?? null,
      });
    } catch {
      // Tisch voll – unten steht der Hinweis.
    }
  }

  const current = getPoker(code);
  const me = current?.players.find((player) => player.id === seatId) ?? null;

  if (!current || !me) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Pokerabend {code}</p>
          <h1 className="hero__title">{current?.phase !== "geben" ? "Hand läuft" : "Kein Platz frei"}</h1>
          <p className="hero__meta">
            {current?.phase !== "geben"
              ? "Mitten in der Hand kommt niemand dazu. Beim nächsten Geben ist wieder Platz."
              : "An diesem Tisch sitzen schon sechs Personen."}
          </p>
        </section>
        <Link className="btn" href="/poker">
          Zurück
        </Link>
      </div>
    );
  }

  const myHand = pokerHand(current, seatId);
  const host = current.players[0]?.id === seatId;
  const revealed = current.phase === "zeigen" || current.phase === "showdown" || current.phase === "abend";
  const winnerNames = current.winners
    ?.map((id) => current.players.find((player) => player.id === id)?.name ?? "")
    .filter(Boolean)
    .join(" und ");

  return (
    <div className="page page--game">
      {current.phase === "geben" && host ? (
        <section className="panel">
          <h2 className="panel__title">Bereit zum Geben</h2>
          <p className="panel__hint">
            Zwei bis sechs Personen, {current.players.length} sitzen. Danach bekommt jede fünf Karten.
          </p>
          <form action={dealPokerAction}>
            <input type="hidden" name="code" value={code} />
            <button type="submit" className="btn" disabled={current.players.length < 2}>
              Karten geben
            </button>
          </form>
          {current.players.length < 2 ? (
            <p className="panel__hint">Es fehlt noch jemand: Code {code} am TV zeigen.</p>
          ) : null}
        </section>
      ) : null}

      {revealed && current.results ? (
        <section className="panel">
          <h2 className="panel__title">{winnerNames ? `${winnerNames} gewinnt` : "Aufgedeckt"}</h2>
          <p className="panel__hint">
            {current.results
              .filter((row) => row.shown)
              .map((row) => `${row.name}: ${row.value.label} (${row.net >= 0 ? "+" : ""}${row.net})`)
              .join(" · ")}
          </p>
          {host ? (
            <div className="evening__actions">
              <form action={nextHandAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="btn">
                  Nächste Hand
                </button>
              </form>
              <form action={finishPokerAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="btn btn--quiet">
                  Abend beenden
                </button>
              </form>
            </div>
          ) : (
            <p className="panel__hint">Der Gastgeber gibt die nächste Hand.</p>
          )}
        </section>
      ) : null}

      <PokerHand code={code} initial={myHand} />

      <p className="panel__hint">
        <Link href={`/poker/${code}/tv`}>TV-Ansicht öffnen</Link>
      </p>
    </div>
  );
}
