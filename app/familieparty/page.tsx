import Link from "next/link";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import FamiliePartyMainMenu from "@/components/familieparty/FamiliePartyMainMenu";
import AreaRail from "@/components/ui/AreaRail";
import Welcome from "@/components/ui/Welcome";
import { StageBar, StageHead } from "@/components/shell/StageChrome";
import { BrandCorner } from "@/components/brand";
import EscapeBack from "@/components/shell/EscapeBack";
import { AREA_NAV } from "@/lib/shell/nav";
import "@/app/handy-welle5.css";
import "@/app/handy-welle6.css";
import { createFamiliePartyAction, createWoLiegtWasRoomAction } from "@/lib/gameActions";
import { getViewer } from "@/lib/auth";
import { getRoom, runningRooms } from "@/lib/games/runtime";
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
  // Eine laufende Runde bleibt erreichbar: Neuladen führt zurück in die Runde,
  // nicht auf die Startseite und nicht in eine neue Runde.
  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const meinRaum =
    runningRooms(Date.now(), "familieparty")
      .map((entry) => getRoom(entry.code))
      .find((room) => room?.players.some((player) => player.id === meId)) ?? null;

  return (
    <main className="fp-menu">
      <EscapeBack href="/bereich/spiele" />
      <div className="fp-menu__mhead">
        <BrandCorner className="fp-menu__brand" />
        <StageHead
          title="FamilieParty"
          context={<p className="stage__day">Spiele</p>}
          icon="gamepad"
        />
      </div>
      {meinRaum ? (
        <section className="fp-menu__resume" aria-labelledby="fp-resume-title">
          <div>
            <p className="fp-menu__kicker">Deine Runde läuft weiter</p>
            <h2 id="fp-resume-title">
              {meinRaum.phase === "lobby" ? "Lobby" : `Runde ${meinRaum.round}`} · Code{" "}
              {meinRaum.code}
            </h2>
          </div>
          <PrimaerKnopf className="fp-menu__resume-action" href={`/spiele/familieparty/${meinRaum.code}`}>
            <Icon name="play" size={18} /> Weiter spielen
          </PrimaerKnopf>
        </section>
      ) : null}

      <div className="fp-menu__mainmenu">
        <FamiliePartyMainMenu />
      </div>

      <div className="fp-menu__secondary">
      <section
        className="fp-menu__practice"
        id="fp-uebung"
        style={{ scrollMarginTop: 84 }}
        aria-labelledby="fp-practice-title"
      >
        <div>
          <p className="fp-menu__kicker">Spiele-Bibliothek</p>
          <h2 id="fp-practice-title">Übungsmodus</h2>
        </div>
        <form action={createFamiliePartyAction}>
          <input type="hidden" name="mode" value="family" />
          <input type="hidden" name="duration" value="20" />
          <input type="hidden" name="players" value="4" />
          <PrimaerKnopf type="submit">
            <Icon name="gamepad" size={18} /> Übungsrunde eröffnen
          </PrimaerKnopf>
        </form>
      </section>

      <section className="fp-menu__practice" aria-labelledby="fp-pin-title">
        <div>
          <p className="fp-menu__kicker">Eigenes Spiel</p>
          <h2 id="fp-pin-title">Wo liegt was?</h2>
        </div>
        <div className="fp-menu__pin-actions">
          <SekundaerKnopf href="/wo-liegt-was">
            <Icon name="globe" size={18} /> Einzelspiel
          </SekundaerKnopf>
          <form action={createWoLiegtWasRoomAction}>
            <SekundaerKnopf type="submit">
              <Icon name="link" size={18} /> Partie als Raum
            </SekundaerKnopf>
          </form>
        </div>
      </section>
      </div>

      {guest ? (
        <section className="fp-menu__guest" id="fp-start" style={{ scrollMarginTop: 84 }}>
          <p className="fp-menu__kicker">Gastmodus</p>
          <h2>Mitspielen mit Code</h2>
          <PrimaerKnopf href="/spiele/beitreten">
            <Icon name="link" size={18} /> Mit Code beitreten
          </PrimaerKnopf>
        </section>
      ) : (
        <form
          action={createFamiliePartyAction}
          className="fp-menu__form"
          id="fp-start"
          style={{ scrollMarginTop: 84 }}
        >
          <p className="fp-menu__swipe">1 Modus · 2 Dauer · 3 Spieler</p>
          <div className="fp-menu__steps">
          <section className="fp-menu__section" aria-labelledby="fp-mode-title">
            <div className="fp-menu__sectionhead">
              <p className="fp-menu__step">1</p>
              <div>
                <h2 id="fp-mode-title">Modus</h2>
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
              <Link className="fp-mode" href="/familieparty/spiel/sofort">
                <span className="fp-mode__body">
                  <strong>Sofortspiel</strong>
                  <small>Ein Minispiel ohne Brett und ohne Taler</small>
                </span>
              </Link>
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
          </div>

          <div className="fp-menu__start">
            <PrimaerKnopf type="submit" className="fp-menu__startbutton">
              <Icon name="play" size={18} /> FamilieParty starten
            </PrimaerKnopf>
            <SekundaerKnopf href="/bereich/spiele"><Icon name="grid" size={18} /> Zurück zur Konsole</SekundaerKnopf>
          </div>
        </form>
      )}
      <div className="fp-menu__mnav">
        <StageBar nav={AREA_NAV} activeHref="/bereich/spiele" />
      </div>
      <div className="fp-menu__rail">
        <AreaRail role={viewer.role} />
      </div>
    </main>
  );
}
