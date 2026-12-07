import Link from "next/link";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { joinSchwimmenAction, openSchwimmenAction } from "@/lib/cards/schwimmenActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Kartentisch · HausBoard" };

export default async function CardsPage({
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
        <p className="eyebrow">Kartentisch · Schwimmen</p>
        <h1 className="hero__title">Der Fernseher ist der Tisch, das Handy ist die Hand</h1>
        <p className="hero__meta">
          Drei Karten, Ziel 31 in einer Farbe, drei Gleiche zählen 30,5. Am TV liegen Stapel und
          offene Karten – die eigene Hand bleibt auf dem eigenen Gerät.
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
          <p className="panel__hint">Gäste kommen mit dem Tischcode herein, der am TV steht.</p>
        ) : (
          <form action={openSchwimmenAction}>
            <button type="submit" className="btn">
              Neuen Tisch aufmachen
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">Mit Code mitspielen</h2>
        <form action={joinSchwimmenAction} className="joinform">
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
        <p className="panel__hint">
          Der Code steht am TV. Tische verschwinden nach zwei Stunden ohne Bewegung.
        </p>
      </section>

      <section className="panel">
        <h2 className="panel__title">Pokerabend</h2>
        <p className="panel__hint">
          Fünf Karten, einmal tauschen, eine Setzrunde – Chips ohne Geldwert. Der Tisch steht unter
          <Link href="/poker"> /poker</Link>.
        </p>
      </section>

      <p className="panel__hint">
        <Link href="/bereich/spiele">Zurück zu den Spielen</Link>
      </p>
    </div>
  );
}
