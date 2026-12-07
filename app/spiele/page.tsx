import Link from "next/link";
import Welcome from "@/components/Welcome";
import { createGameAction } from "@/lib/gameActions";
import { canSeeEveningGames } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { GAMES, GAME_IDS } from "@/lib/games/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const params = await searchParams;
  const guest = viewer.kind === "guest";

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">{guest ? "Gastmodus · Spiele" : "Spiele"}</p>
        <h1 className="hero__title">Zusammen spielen</h1>
        <p className="hero__meta">
          Am TV die große Anzeige, am Handy der Controller. Spielpunkte bleiben in der Runde und
          zählen nicht für den Haushalt.
        </p>
      </section>

      {params.fehler === "code" ? (
        <p className="notice">Diesen Raum gibt es nicht mehr. Bitte neuen Code eingeben.</p>
      ) : null}

      <section className="panel panel--spielabend">
        <p className="eyebrow">Spielabend</p>
        <h2 className="panel__title">Sechs Disziplinen, ein Podest</h2>
        <p className="panel__meta">
          Zeiger stoppen, Schätzfrage, Farbfolge, Schnelltippen, Wippe und zum Schluss die
          Hausrallye – mit Zwischenstand nach jeder Disziplin und dem Podest am Ende.
        </p>
        <div className="evening__actions">
          {guest ? (
            <p className="panel__hint">
              Gäste spielen mit, wenn ein Haushaltsgerät den Abend eröffnet hat: Der Code am TV
              gilt zehn Minuten und ersetzt den Gast-Code.
            </p>
          ) : (
            <form action={createGameAction}>
              <input type="hidden" name="game" value="spielabend" />
              <button type="submit" className="btn">
                Spielabend eröffnen
              </button>
            </form>
          )}
          <Link className="btn btn--quiet" href="/spiele/spielabend">
            Regeln &amp; Beitreten
          </Link>
        </div>
      </section>

      <div className="gamecards">
        {GAME_IDS.filter((id) => id !== "spielabend").map((id) => {
          const meta = GAMES[id];
          return (
            <article key={id} className="gamecard">
              {meta.cover ? (
                <img
                  className="gamecard__cover"
                  src={meta.cover.src}
                  srcSet={meta.cover.srcSet}
                  sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
                  alt={meta.cover.alt}
                  width={1280}
                  height={720}
                  loading="lazy"
                />
              ) : (
                <div className="gamecard__cover gamecard__cover--token" aria-hidden>
                  <span className="gamecard__cover-grid" />
                </div>
              )}
              <div className="gamecard__body">
                <p className="gamecard__tag">
                  {meta.players} · {meta.duration}
                </p>
                <h2 className="gamecard__title">{meta.title}</h2>
                <p className="gamecard__text">{meta.tagline}</p>
                <ul className="gamecard__rules">
                  {meta.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
                <div className="gamecard__actions">
                  {guest ? null : (
                    <form action={createGameAction}>
                      <input type="hidden" name="game" value={id} />
                      <button type="submit" className="btn">
                        Runde starten
                      </button>
                    </form>
                  )}
                  <Link className="btn btn--quiet" href={`/spiele/${id}`}>
                    Regeln &amp; Beitreten
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {canSeeEveningGames(viewer) ? (
        <section className="panel panel--evening">
          <p className="eyebrow">Abend · 18+</p>
          <h2 className="panel__title">Ich hab noch nie</h2>
          <p className="panel__meta">
            Ein Kartendeck für gesellige Abende. Wasser zählt genauso, Aussetzen ist immer okay.
            Nur für freigegebene Erwachsene; Gäste haben keinen Zugang.
          </p>
          <div className="evening__actions">
            <Link className="btn" href="/spiele/abend">
              Abendspiele öffnen
            </Link>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <p className="eyebrow">Spielewelt · Etappe E1</p>
        <h2 className="panel__title">Bühne &amp; Blitzduell</h2>
        <p className="panel__meta">
          Ein Fernseher als Bühne, jedes Handy als Controller. Fünf Runden, ein Reiz,
          wer zuerst das richtige Feld tippt, holt den Punkt. Zeit misst der Server.
        </p>
        <div className="evening__actions">
          <Link className="btn" href="/spiele/welt">
            Bühne öffnen
          </Link>
          <Link className="btn btn--quiet" href="/spiele/welt/beitreten">
            Mit Raumcode beitreten
          </Link>
        </div>
        <p className="panel__hint">
          {guest
            ? "Gäste spielen mit; eine Bühne eröffnet die Familie."
            : "Eigener Bereich mit eigenem Design – Spielpunkte bleiben in der Runde."}
        </p>
      </section>

      <section className="panel">
        <h2 className="panel__title">Mit Code beitreten</h2>
        <p className="panel__meta">
          Der Code steht am TV. Vier Ziffern, keine Anmeldung nötig – die Sitzung zählt.
        </p>
        <form action="/spiele/beitreten" method="get" className="joinform">
          <input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            placeholder="0000"
            aria-label="Raumcode"
            required
          />
          <button type="submit" className="btn">
            Beitreten
          </button>
        </form>
        {guest ? (
          <p className="panel__hint">
            Gäste spielen mit und bedienen ihr Handy selbst – eine Runde eröffnen kann nur die
            Familie.
          </p>
        ) : null}
      </section>

      <section className="panel">
        <h2 className="panel__title">Solo</h2>
        <p className="panel__meta">Kein Raum nötig, nur eine Kartei für zwischendurch.</p>
        <Link className="btn btn--quiet" href="/spiele/solo">
          Memory öffnen
        </Link>
      </section>
    </div>
  );
}
