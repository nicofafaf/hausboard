import Link from "next/link";
import WeltPad from "@/components/welt/WeltPad";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { publicWelt } from "@/lib/spielewelt/engine";
import { addWeltPlayer, getWeltRoom, touchWeltPlayer } from "@/lib/spielewelt/runtime";

export const dynamic = "force-dynamic";

/** Handy-Controller des Blitzduells. */
export default async function WeltControllerPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const name = viewer.kind === "family" ? viewer.name : "Gast";

  let room = getWeltRoom(code);
  if (!room) {
    return (
      <div className="page welt-joinpage">
        <section className="welt-joinhead">
          <p className="welt-eyebrow">Spielewelt</p>
          <h1 className="welt-joinhead__title">Raum beendet</h1>
          <p className="welt-muted">
            Diesen Raum gibt es nicht mehr. Räume verschwinden nach zwei Stunden ohne
            Aktivität.
          </p>
        </section>
        <Link className="btn" href="/spiele/welt/beitreten">
          Neuen Code eingeben
        </Link>
      </div>
    );
  }

  if (!room.players.some((player) => player.id === meId)) {
    if (room.phase === "lobby") {
      try {
        room = addWeltPlayer(code, { id: meId, name, guest: viewer.kind === "guest" }) ?? room;
      } catch {
        // Voll – unten steht der Hinweis.
      }
    }
  }

  const me = room.players.find((player) => player.id === meId);
  if (!me) {
    return (
      <div className="page welt-joinpage">
        <section className="welt-joinhead">
          <p className="welt-eyebrow">Spielewelt</p>
          <h1 className="welt-joinhead__title">Runde läuft schon</h1>
          <p className="welt-muted">
            Du kannst nach der Auswertung wieder einsteigen. Die Gastgeber-Person startet
            dann eine neue Runde.
          </p>
        </section>
        <Link className="btn" href="/spiele">
          Zum Spiele-Hub
        </Link>
      </div>
    );
  }

  touchWeltPlayer(code, meId);

  return (
    <div className="welt-page">
      <WeltPad
        code={room.code}
        initial={publicWelt(room, "play", Date.now(), meId)}
        meId={meId}
        isGuest={viewer.kind === "guest"}
      />
    </div>
  );
}
