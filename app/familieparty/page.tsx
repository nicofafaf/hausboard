import { cookies } from "next/headers";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { sFuer } from "@/lib/i18n/ui";
import { leseSprache, SPRACHE_COOKIE } from "@/lib/i18n/sprache";
import FamiliePartyMainMenu from "@/components/familieparty/FamiliePartyMainMenu";
import Welcome from "@/components/ui/Welcome";
import { StageHead } from "@/components/shell/StageChrome";
import { BrandCorner } from "@/components/brand";
import EscapeBack from "@/components/shell/EscapeBack";
import { createWoLiegtWasRoomAction } from "@/lib/gameActions";
import { getViewer } from "@/lib/auth";
import { getRoom, runningRooms } from "@/lib/games/runtime";
import "@/app/handy-welle5.css";
import "@/app/handy-welle6.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "FamilieParty · HausBoard" };

/**
 * Einstieg in FamilieParty am Handy: verbinden mit dem Code vom TV (neue
 * Lobby), die laufende Runde fortsetzen oder ohne Einsatz üben. Modus, Dauer
 * und Spielerzahl wählt der TV in der Lobby; die alte Startlogik am Handy ist weg.
 */
export default async function FamiliePartyPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const cookieStore = await cookies();
  const sprache = leseSprache(cookieStore.get(SPRACHE_COOKIE)?.value);
  const s = sFuer(sprache);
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
          context={<p className="stage__day">{s("Spiele")}</p>}
          icon="gamepad"
          sprache={sprache}
        />
      </div>
      {meinRaum ? (
        <section className="fp-menu__resume" aria-labelledby="fp-resume-title">
          <div>
            <p className="fp-menu__kicker">{s("Deine Runde läuft weiter")}</p>
            <h2 id="fp-resume-title">
              {meinRaum.phase === "lobby" ? s("Lobby") : s("Runde {n}", { n: meinRaum.round })} · {s("Code")}{" "}
              {meinRaum.code}
            </h2>
          </div>
          <PrimaerKnopf className="fp-menu__resume-action" href={`/spiele/familieparty/${meinRaum.code}`}>
            <Icon name="play" size={18} /> {s("Weiter spielen")}
          </PrimaerKnopf>
        </section>
      ) : null}

      <div className="fp-menu__mainmenu">
        <FamiliePartyMainMenu />
      </div>

      <section
        className="fp-menu__practice"
        id="fp-start"
        style={{ scrollMarginTop: 84 }}
        aria-labelledby="fp-connect-title"
      >
        <div>
          <p className="fp-menu__kicker">{s("Neue Partie")}</p>
          <h2 id="fp-connect-title">{s("Code vom Fernseher")}</h2>
        </div>
        <PrimaerKnopf href="/verbinden">
          <Icon name="link" size={18} /> {s("Verbinden")}
        </PrimaerKnopf>
      </section>

      <div className="fp-menu__secondary">
        <section
          className="fp-menu__practice"
          id="fp-uebung"
          style={{ scrollMarginTop: 84 }}
          aria-labelledby="fp-practice-title"
        >
          <div>
            <p className="fp-menu__kicker">{s("Spiele-Bibliothek")}</p>
            <h2 id="fp-practice-title">{s("Übungsrunde")}</h2>
          </div>
          <SekundaerKnopf href="/familieparty/spiel/sofort">
            <Icon name="gamepad" size={18} /> {s("Sofortspiel")}
          </SekundaerKnopf>
        </section>

        <section className="fp-menu__practice" aria-labelledby="fp-pin-title">
          <div>
            <p className="fp-menu__kicker">{s("Eigenes Spiel")}</p>
            <h2 id="fp-pin-title">{s("Wo liegt was?")}</h2>
          </div>
          <div className="fp-menu__pin-actions">
            <SekundaerKnopf href="/wo-liegt-was">
              <Icon name="globe" size={18} /> {s("Einzelspiel")}
            </SekundaerKnopf>
            <form action={createWoLiegtWasRoomAction}>
              <SekundaerKnopf type="submit">
                <Icon name="link" size={18} /> {s("Partie als Raum")}
              </SekundaerKnopf>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
