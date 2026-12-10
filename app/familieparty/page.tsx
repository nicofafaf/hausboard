import Link from "next/link";
import FamiliePartyMainMenu from "@/components/familieparty/FamiliePartyMainMenu";
import Welcome from "@/components/ui/Welcome";
import { createFamiliePartyAction, createWoLiegtWasRoomAction } from "@/lib/gameActions";
import { getViewer } from "@/lib/auth";
import { FAMILIE_PARTY_DURATIONS } from "@/lib/familieparty/logic";

export const dynamic = "force-dynamic";

export const metadata = { title: "FamilieParty · HausBoard" };

/**
 * Der Einstieg in FamilieParty: Modus, Dauer, Spielerzahl und die letzte
 * Runde. Die Kacheln sind für den Fernseher gebaut; die Runde selbst lebt
 * anschließend im normalen Spiele-Raum mit Code und Reconnect.
 */
export default async function FamiliePartyPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest";

  return (
    <main className="fp-menu">
      <section className="fp-stage-cta" aria-labelledby="fp-stage-cta-title">
        <div>
          <p className="fp-stage-cta__kicker">Vollbild-Bühne</p>
          <h1 id="fp-stage-cta-title">FamilieParty spielt im Vollbild</h1>
          <p>
            Start, Modus, Charaktere und das Brett liegen auf einer Bühne. Keine Navigation,
            kein Installationshinweis, ein Bildschirm.
          </p>
        </div>
        <Link className="btn fp-stage-cta__button" href="/familieparty/spiel">
          Bühne öffnen
        </Link>
      </section>
      <FamiliePartyMainMenu />

      <section
        className="fp-menu__practice"
        id="fp-uebung"
        style={{ scrollMarginTop: 84 }}
        aria-labelledby="fp-practice-title"
      >
        <div>
          <p className="fp-menu__kicker">Spiele-Bibliothek</p>
          <h2 id="fp-practice-title">Übungsmodus</h2>
          <p>
            Jede der 30 Karten vorher ausprobieren: eigener Raum, gleiche Bühne, kein Einsatz,
            keine Taler, keine Wertung. Beim Minispiel „Üben“ wählen – im echten Spiel zählt
            danach nur die Runde.
          </p>
        </div>
        <form action={createFamiliePartyAction}>
          <input type="hidden" name="mode" value="family" />
          <input type="hidden" name="duration" value="20" />
          <input type="hidden" name="players" value="4" />
          <button type="submit" className="btn">
            Übungsrunde eröffnen
          </button>
        </form>
      </section>

      <section className="fp-menu__practice" aria-labelledby="fp-pin-title">
        <div>
          <p className="fp-menu__kicker">Eigenes Spiel</p>
          <h2 id="fp-pin-title">Wo liegt was?</h2>
          <p>
            Karten-Pin mit vier Zoomstufen: Foto ansehen, Fahne setzen, Distanz messen.
            Zwei Orte in der Partie, fünf im Einzelspiel – ohne Katalogeintrag.
          </p>
        </div>
        <div className="fp-menu__pin-actions">
          <Link className="btn" href="/wo-liegt-was">
            Einzelspiel
          </Link>
          <form action={createWoLiegtWasRoomAction}>
            <button type="submit" className="btn">
              Partie als Raum
            </button>
          </form>
        </div>
      </section>

      {guest ? (
        <section className="fp-menu__guest" id="fp-start" style={{ scrollMarginTop: 84 }}>
          <p className="fp-menu__kicker">Gastmodus</p>
          <h2>Mitspielen mit Code</h2>
          <p>
            Eine Runde eröffnet die Familie. Frag am TV nach dem Raumcode und tritt am Handy bei –
            ohne Konto und ohne Eintrag in den Haushalt.
          </p>
          <Link className="btn" href="/spiele/beitreten">
            Mit Code beitreten
          </Link>
        </section>
      ) : (
        <form
          action={createFamiliePartyAction}
          className="fp-menu__form"
          id="fp-start"
          style={{ scrollMarginTop: 84 }}
        >
          <section className="fp-menu__section" aria-labelledby="fp-mode-title">
            <div className="fp-menu__sectionhead">
              <p className="fp-menu__step">1</p>
              <div>
                <h2 id="fp-mode-title">Modus</h2>
                <p>Was spielt ihr heute? Die Kacheln bleiben auch aus drei Metern lesbar.</p>
              </div>
            </div>
            <fieldset className="fp-modes">
              <legend className="fp-sr">Modus wählen</legend>
              <label className="fp-mode">
                <input type="radio" name="mode" value="family" defaultChecked />
                <span className="fp-mode__body">
                  <strong>FamilieParty</strong>
                  <small>Stadtkarte, Schlüssel, Laterne</small>
                </span>
              </label>
              <div className="fp-mode fp-mode--soon" aria-disabled="true">
                <span className="fp-mode__body">
                  <strong>Nur Minigames</strong>
                  <small>bald · die sechs Disziplinen kommen später</small>
                </span>
                <span className="fp-mode__badge">bald</span>
              </div>
              <label className="fp-mode">
                <input type="radio" name="mode" value="duel" />
                <span className="fp-mode__body">
                  <strong>Duell</strong>
                  <small>Zwei Personen, ein gemeinsamer Weg</small>
                </span>
              </label>
              <label className="fp-mode">
                <input type="radio" name="mode" value="city" />
                <span className="fp-mode__body">
                  <strong>Stadtrunde</strong>
                  <small>Die Karte im Mittelpunkt</small>
                </span>
              </label>
              <label className="fp-mode">
                <input type="radio" name="mode" value="guests" />
                <span className="fp-mode__body">
                  <strong>Gästeabend</strong>
                  <small>Gäste spielen ohne Konto mit</small>
                </span>
              </label>
            </fieldset>
          </section>

          <section className="fp-menu__section" aria-labelledby="fp-duration-title">
            <div className="fp-menu__sectionhead">
              <p className="fp-menu__step">2</p>
              <div>
                <h2 id="fp-duration-title">Dauer</h2>
                <p>Die Dauer bestimmt die Rundenzahl – serverseitig, nicht am Handy.</p>
              </div>
            </div>
            <fieldset className="fp-durations">
              <legend className="fp-sr">Dauer wählen</legend>
              {FAMILIE_PARTY_DURATIONS.map((entry) => (
                <label key={entry.minutes} className="fp-duration">
                  <input
                    type="radio"
                    name="duration"
                    value={entry.minutes}
                    defaultChecked={entry.minutes === 20}
                  />
                  <span>
                    <strong>{entry.minutes} Min.</strong>
                    <small>{entry.rounds} Runden</small>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>

          <section className="fp-menu__section" aria-labelledby="fp-players-title">
            <div className="fp-menu__sectionhead">
              <p className="fp-menu__step">3</p>
              <div>
                <h2 id="fp-players-title">Spieler</h2>
                <p>Zwei bis vier Plätze. Gäste zählen mit, schreiben aber nichts in die Datenbank.</p>
              </div>
            </div>
            <fieldset className="fp-players">
              <legend className="fp-sr">Spielerzahl wählen</legend>
              {[2, 3, 4].map((count) => (
                <label key={count} className="fp-player">
                  <input
                    type="radio"
                    name="players"
                    value={count}
                    defaultChecked={count === 4}
                  />
                  <span>
                    <strong>{count}</strong>
                    <small>Spieler</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="fp-switches">
              <label className="fp-switch">
                <input type="checkbox" name="tempo" value="flott" />
                <span>
                  <strong>Tempo flott</strong>
                  <small>Ganze Partie schneller · Server hält den kürzeren Takt</small>
                </span>
              </label>
              <label className="fp-switch">
                <input type="checkbox" name="lastRoundDouble" />
                <span>
                  <strong>Letzte Runde zählt doppelt</strong>
                  <small>Schlüssel in der Schlussrunde doppelt sammeln</small>
                </span>
              </label>
              <label className="fp-switch">
                <input type="checkbox" name="drinks" />
                <span>
                  <strong>Trinkspiel</strong>
                  <small>Standard aus · Wasser zählt · niemand muss mittrinken</small>
                </span>
              </label>
            </div>
          </section>

          <div className="fp-menu__start">
            <button type="submit" className="btn fp-menu__startbutton">
              FamilieParty starten
            </button>
            <p>Die Runde öffnet sich am Handy. Das TV zeigt den Code für alle anderen.</p>
            <Link href="/bereich/spiele">Zurück zur Konsole</Link>
          </div>
        </form>
      )}
    </main>
  );
}
