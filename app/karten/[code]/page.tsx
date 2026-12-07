import Link from "next/link";
import CardHand from "@/components/cards/CardHand";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { addSeat, getTable } from "@/lib/cards/runtime";
import { dealTableAction } from "@/lib/cards/actions";
import { handView } from "@/lib/cards/table";
import { loadPerson } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function CardTablePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const table = getTable(code);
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

  if (!table.players.some((player) => player.id === seatId)) {
    addSeat(code, {
      id: seatId,
      name: viewer.kind === "family" ? viewer.name : "Gast",
      avatarSeed: person?.avatarSeed ?? null,
    });
  }

  const current = getTable(code);
  const me = current?.players.find((player) => player.id === seatId) ?? null;

  if (!current || !me) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Kartentisch {code}</p>
          <h1 className="hero__title">Kein Platz frei</h1>
          <p className="hero__meta">An diesem Tisch sitzen schon vier Personen.</p>
        </section>
        <Link className="btn" href="/karten">
          Zurück
        </Link>
      </div>
    );
  }

  const myHand = handView(current, seatId);
  const isHost = current.players[0]?.id === seatId;

  return (
    <div className="page page--game">
      {isHost && !current.dealt ? (
        <section className="panel">
          <h2 className="panel__title">Bereit zum Geben</h2>
          <p className="panel__hint">
            Sind alle da? Dann verteilt der Server fünf Karten je Person – gemischt aus dem Seed
            dieses Tisches.
          </p>
          <form action={dealTableAction}>
            <input type="hidden" name="code" value={code} />
            <button type="submit" className="btn">
              Karten geben
            </button>
          </form>
        </section>
      ) : null}

      <CardHand code={code} initial={myHand} />

      <p className="panel__hint">
        <Link href={`/karten/${code}/tv`}>TV-Ansicht öffnen</Link>
      </p>
    </div>
  );
}
