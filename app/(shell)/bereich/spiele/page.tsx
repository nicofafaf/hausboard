import Link from "next/link";
import Stage from "@/components/shell/Stage";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { createFamiliePartyAction } from "@/lib/gameActions";
import { runningRooms } from "@/lib/games/runtime";
import { familyMinigameCatalog } from "@/lib/familieparty/minigames/framework";
import { gameRecordSummary } from "@/lib/familieparty/records";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import { stageCards, withRunning } from "@/lib/shell/stage";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

/**
 * Spiele als Bühne: fünf Spiele mit Bild, das mittlere im warmen Licht.
 * Darunter bleibt, was den Abend vorbereitet: Übungsrunde, Partie und Rekorde.
 */
export default async function GamesAreaPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest";
  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : null;
  // Gäste sehen keinen fremden Raumcode; nur die Familie bekommt "Weiter spielen".
  const cards = withRunning(stageCards(), guest ? [] : runningRooms(), { guest });
  const practiceCatalog = familyMinigameCatalog();
  const start = cards.findIndex((card) => card.status !== null);

  return (
    <div className="stagepage">
      <Stage
        title="Spiele"
        context={<JoinCodeForm />}
        cards={cards}
        nav={guest ? GUEST_NAV : AREA_NAV}
        activeHref="/bereich/spiele"
        initialIndex={start >= 0 ? start : 0}
      />

      <section className="stagepage__more" aria-labelledby="spiele-mehr">
        <h2 className="stagepage__more-title" id="spiele-mehr">
          Mehr zum Spielabend
        </h2>
        <div className="games">
          <form action={createFamiliePartyAction} className="areapage__form games__practice">
            <input type="hidden" name="mode" value="family" />
            <input type="hidden" name="duration" value="20" />
            <input type="hidden" name="players" value="4" />
            <button type="submit" className="areapage__action">
              Gemeinsame Übungsrunde
              <small>
                Gleicher Raum, gleiche Bühne wie eine Lobby. Beim Minispiel „Üben“ wählen – ohne
                Wetten, Taler oder Rekord.
              </small>
            </button>
          </form>
          <Link className="areapage__action games__pin" href="/spiele/woliegtwas">
            Wo liegt was? · Partie im Raum
            <small>TV und Handys per Code verbunden – zwei Orte, Fahnen, Fluglinie und Goldring.</small>
          </Link>
          <Link className="areapage__action games__pin" href="/wo-liegt-was?orte=5">
            Wo liegt was? · Einzelspiel
            <small>Am selben Gerät, fünf Orte, rund 2:10 Minuten – ohne Raum und ohne Taler.</small>
          </Link>
          <section className="fp-records" aria-label="Familienrekorde">
            <h3>Rekordbuch</h3>
            <ul>
              {practiceCatalog.map((entry) => {
                const summary = gameRecordSummary(entry.id, playerId);
                return (
                  <li key={entry.id}>
                    <strong>{entry.title}</strong>
                    <span>{summary.family ?? "noch kein Rekord"}</span>
                    {summary.personal ? <small>{summary.personal}</small> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </section>
    </div>
  );
}
