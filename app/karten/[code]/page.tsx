import Link from "next/link";
import SchwimmenHand from "@/components/cards/SchwimmenHand";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { MAX_STROKES, schwimmenHand } from "@/lib/cards/schwimmen";
import { dealSchwimmenAction, nextRoundAction } from "@/lib/cards/schwimmenActions";
import { getSchwimmen, joinSchwimmen } from "@/lib/cards/schwimmenRuntime";
import { loadPerson } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function CardTablePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const table = getSchwimmen(code);
  if (!table) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Kartentisch</p>
          <h1 className="hero__title">Tisch beendet</h1>
          <p className="hero__meta">
            Diesen Tisch gibt es nicht mehr. Tische verschwinden nach zwei Stunden ohne Bewegung.
          </p>
        </section>
        <Link className="btn" href="/karten">
          Neuen Tisch aufmachen
        </Link>
      </div>
    );
  }

  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const seatId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const person = viewer.kind === "family" ? await loadPerson(viewer.personId) : null;

  if (!table.players.some((player) => player.id === seatId) && !table.dealt) {
    try {
      joinSchwimmen(code, {
        id: seatId,
        name: viewer.kind === "family" ? viewer.name : "Gast",
        avatarSeed: person?.avatarSeed ?? null,
      });
    } catch {
      // Tisch voll – unten steht der Hinweis.
    }
  }

  const current = getSchwimmen(code);
  const me = current?.players.find((player) => player.id === seatId) ?? null;

  if (!current || !me) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Kartentisch {code}</p>
          <h1 className="hero__title">{current?.dealt ? "Runde läuft" : "Kein Platz frei"}</h1>
          <p className="hero__meta">
            {current?.dealt
              ? "Mitten in der Runde kommt niemand dazu. Beim nächsten Geben ist wieder Platz."
              : "An diesem Tisch sitzen schon vier Personen."}
          </p>
        </section>
        <Link className="btn" href="/karten">
          Zurück
        </Link>
      </div>
    );
  }

  const myHand = schwimmenHand(current, seatId);
  const host = current.players[0]?.id === seatId;
  const reveal = current.phase === "aufdecken" || current.phase === "runde";
  const out = me.strokes >= MAX_STROKES;

  return (
    <div className="page page--game">
      {!current.dealt && host ? (
        <section className="panel">
          <h2 className="panel__title">Bereit zum Geben</h2>
          <p className="panel__hint">
            Mindestens zwei Personen, höchstens vier. Danach bekommt jede drei Karten und eine
            offene Karte liegt in der Mitte.
          </p>
          <form action={dealSchwimmenAction}>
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

      {out ? (
        <section className="panel">
          <h2 className="panel__title">Fünf Striche</h2>
          <p className="panel__hint">
            Für diese Runde bist du raus. Der Abend läuft weiter – beim nächsten Geben schaust du zu.
          </p>
        </section>
      ) : null}

      {reveal && host ? (
        <section className="panel">
          <h2 className="panel__title">Nächste Runde</h2>
          <p className="panel__hint">
            {current.result?.loserIds.length
              ? `${current.result.loserIds
                  .map((id) => current.players.find((player) => player.id === id)?.name ?? "Jemand")
                  .join(" und ")} bekommt einen Strich.`
              : "Gleichstand – diesmal bekommt niemand einen Strich."}
          </p>
          <form action={nextRoundAction}>
            <input type="hidden" name="code" value={code} />
            <button type="submit" className="btn">
              Neu geben
            </button>
          </form>
        </section>
      ) : null}

      <SchwimmenHand code={code} initial={myHand} />

      <p className="panel__hint">
        <Link href={`/karten/${code}/tv`}>TV-Ansicht öffnen</Link>
      </p>
    </div>
  );
}
