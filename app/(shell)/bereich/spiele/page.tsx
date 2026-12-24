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
import "../../../handy-welle5.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

/**
 * Spiele als Bühne: fünf Spiele mit Bild, das mittlere im warmen Licht.
 * Darunter nur drei große Kacheln und eine Rekordzeile, kein Fließtext.
 */
export default async function GamesAreaPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest" || (viewer.kind === "family" && viewer.role === "GUEST");
  const playerId =
    viewer.kind === "family" && viewer.role !== "GUEST" ? `p:${viewer.personId}` : null;
  // Gäste sehen keinen fremden Raumcode; nur die Familie bekommt "Weiter spielen".
  const cards = withRunning(stageCards(), guest ? [] : runningRooms(), { guest });
  const practiceCatalog = familyMinigameCatalog();
  const start = cards.findIndex((card) => card.status !== null);

  return (
    <div className="stagepage">
      <Stage
        title="Spiele"
        icon="gamepad"
        context={<JoinCodeForm />}
        cards={cards}
        nav={guest ? GUEST_NAV : AREA_NAV}
        activeHref="/bereich/spiele"
        initialIndex={start >= 0 ? start : 0}
      />

      <section className="stagepage__more" aria-label="Schnellstart">
        <div className="stagepage__quick">
          <form action={createFamiliePartyAction} className="stagepage__tile-form">
            <input type="hidden" name="mode" value="family" />
            <input type="hidden" name="duration" value="20" />
            <input type="hidden" name="players" value="4" />
            <button type="submit" className="stagepage__tile">
              <span className="stagepage__tile-kicker">Übungsrunde</span>
              <strong className="stagepage__tile-title">Gemeinsam üben</strong>
            </button>
          </form>
          <Link className="stagepage__tile" href="/spiele/woliegtwas">
            <span className="stagepage__tile-kicker">Partie</span>
            <strong className="stagepage__tile-title">Wo liegt was?</strong>
          </Link>
          <Link className="stagepage__tile" href="/bereich/spiele/einzelspiel">
            <span className="stagepage__tile-kicker">Einzelspiel</span>
            <strong className="stagepage__tile-title">Bibliothek</strong>
          </Link>
        </div>

        <details className="stagepage__records">
          <summary>Rekordbuch</summary>
          <div className="stagepage__record-list">
            {practiceCatalog.map((entry) => {
              const summary = gameRecordSummary(entry.id, playerId);
              return (
                <span key={entry.id} className="stagepage__record">
                  <strong>{entry.title}</strong>
                  <span>{summary.family ?? "kein Rekord"}</span>
                </span>
              );
            })}
          </div>
        </details>

        <div className="stagepage__recflat" aria-label="Rekordbuch am Handy">
          <p className="stagepage__reckicker">Rekordbuch</p>
          {(() => {
            const rows = practiceCatalog.map((entry) => ({
              entry,
              summary: gameRecordSummary(entry.id, playerId),
            }));
            const withRecord = rows.filter((row) => row.summary.family);
            return (withRecord.length > 0 ? withRecord : rows).slice(0, 3).map(({ entry, summary }) => (
              <p key={entry.id} className="stagepage__recrow">
                <strong>{entry.title}</strong>
                <span>{summary.family ?? "kein Rekord"}</span>
              </p>
            ));
          })()}
        </div>
      </section>
    </div>
  );
}
