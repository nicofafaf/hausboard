import Link from "next/link";
import { forbidden } from "next/navigation";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { activityPlayerIdForViewer } from "@/lib/activity/server";
import { activityRoomForPlayer } from "@/lib/activity/runtime";
import { activityJoinAction, activityOpenAction } from "@/lib/activityActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity · HausBoard" };

/**
 * Einstieg in Activity am Handy: eigene Runde eröffnen (Familie) oder mit dem
 * Raumcode am TV beitreten. Der Fernseher läuft unter /tv/activity.
 */
export default async function ActivityHomePage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();
  const params = await searchParams;
  const meId = activityPlayerIdForViewer(viewer);
  const room = meId ? activityRoomForPlayer(meId) : null;

  return (
    <div className="act-page">
      <main className="act-join">
        <header className="act-hand__head">
          <div>
            <p className="act-join__eyebrow">Activity</p>
            <h1 className="act-join__title">Zeichnen, Pantomime, Beschreiben</h1>
          </div>
        </header>

        <p className="act-join__lead">
          Ihr spielt in Teams am Fernseher. Der TV zeigt Timer, Kategorie und Punkte. Den Begriff
          bekommt nur das Handy der Person, die gerade zeichnet, spielt oder erklärt. Gezeichnet und
          aufgeschrieben wird auf Papier.
        </p>

        {room ? (
          <section className="act-join__resume" aria-labelledby="act-resume-title">
            <h2 className="act-hand__h2" id="act-resume-title">
              {room.phase === "lobby" ? "Deine Lobby wartet" : room.phase === "ergebnis" ? "Deine Partie ist beendet" : "Deine Partie läuft"}
            </h2>
            <p className="act-hand__hint">Raumcode {room.code}</p>
            <Link href={`/activity/${room.code}`} className="act-hand__primary">
              Weiter zur Runde
            </Link>
          </section>
        ) : null}

        <ol className="act-join__list">
          <li>Zwei bis vier Teams spielen am TV. Der Raumcode steht dort groß.</li>
          <li>Tritt mit dem Code bei und wähle dein Team.</li>
          <li>
            Ein Zug dauert 60 Sekunden. Richtig gibt einen Punkt, Weiter bringt den nächsten
            Begriff.
          </li>
          <li>
            Der TV zeigt nur Timer, Kategorie, Runde und Punkte – nie den Begriff.
          </li>
        </ol>

        {params.fehler === "gast" ? (
          <p className="act-join__error" role="alert">
            Als Gast trittst du mit dem Raumcode bei, den die Familie am Fernseher eröffnet hat.
          </p>
        ) : null}

        {viewer.kind !== "guest" ? (
          <form action={activityOpenAction}>
            <button type="submit" className="act-hand__primary" style={{ width: "100%" }}>
              Neue Runde eröffnen
            </button>
          </form>
        ) : null}

        <section className="act-hand__block" aria-labelledby="act-code-title">
          <h2 className="act-hand__h2" id="act-code-title">
            Mit Raumcode beitreten
          </h2>
          <form action={activityJoinAction} className="act-hand__rename">
            <label className="act-hand__label" htmlFor="act-code-input">
              Raumcode vom Fernseher
            </label>
            <div className="act-join__joinrow">
              <input
                id="act-code-input"
                name="code"
                className="act-hand__input"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoComplete="off"
                placeholder="0000"
                style={{ letterSpacing: "0.4em", fontSize: 22 }}
              />
              <button type="submit" className="act-hand__secondary">
                Beitreten
              </button>
            </div>
          </form>
          {params.fehler === "code" ? (
            <p className="act-join__error" role="alert">
              Diesen Raum gibt es nicht (mehr). Sieh am Fernseher nach dem Code.
            </p>
          ) : null}
          {params.fehler === "gesperrt" ? (
            <p className="act-join__error" role="alert">
              Zu viele Versuche. Warte kurz und versuche es erneut.
            </p>
          ) : null}
          <p className="act-join__hint">
            Am Fernseher öffnest du <strong>/tv/activity</strong>.
          </p>
        </section>

        <footer className="act-hand__foot">
          <Link href="/bereich/spiele" className="act-hand__link">
            Spiele-Hub
          </Link>
          {viewer.kind === "guest" ? (
            <Link href="/" className="act-hand__link">
              Anmeldung
            </Link>
          ) : null}
        </footer>
      </main>
    </div>
  );
}
