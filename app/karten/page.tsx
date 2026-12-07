import Link from "next/link";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { joinTableAction, openTableAction } from "@/lib/cards/actions";
import { getTable } from "@/lib/cards/runtime";

export const dynamic = "force-dynamic";

export const metadata = { title: "Kartentisch · HausBoard" };

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; tisch?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const { fehler, tisch } = await searchParams;
  const guest = viewer.kind !== "family";
  const table = tisch ? getTable(tisch.replace(/\D/g, "").slice(0, 4)) : null;

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Kartentisch</p>
        <h1 className="hero__title">Der Fernseher ist der Tisch, das Handy ist die Hand</h1>
        <p className="hero__meta">
          Am TV liegen Stapel, offene Karten und Plätze. Die eigene Hand erscheint nur auf dem
          eigenen Gerät – der Server mischt, gibt und deckt auf.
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
        {guest ? (
          <p className="panel__hint">
            Gäste kommen mit dem Tischcode herein, der am TV steht.
          </p>
        ) : (
          <form action={openTableAction}>
            <button type="submit" className="btn">
              Neuen Tisch aufmachen
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">Mit Code mitspielen</h2>
        <form action={joinTableAction} className="joinform">
          <input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            placeholder="0000"
            aria-label="Tischcode"
            defaultValue={table?.code ?? ""}
            required
          />
          <button type="submit" className="btn btn--quiet">
            Platz nehmen
          </button>
        </form>
        <p className="panel__hint">
          Der Code steht am TV. Tische verschwinden nach zwei Stunden ohne Bewegung.
        </p>
      </section>

      <p className="panel__hint">
        <Link href="/spiele">Zurück zu den Spielen</Link>
      </p>
    </div>
  );
}
