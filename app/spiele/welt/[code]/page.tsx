import WeltPad from "@/components/welt/WeltPad";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
import { publicWelt } from "@/lib/spielewelt/engine";
import {
  addWeltPlayer,
  getWeltRoom,
  reattachWeltPlayer,
  visitWeltPlayer,
} from "@/lib/spielewelt/runtime";
import { readWeltResume } from "@/lib/spielewelt/resume";
import { PrimaerKnopf } from "@/components/ui/hb";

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

  const sessionId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const name = viewer.kind === "family" ? viewer.name : "Gast";
  const token = await readWeltResume(code);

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
        <PrimaerKnopf href="/spiele/welt/beitreten">
          Neuen Code eingeben
        </PrimaerKnopf>
      </div>
    );
  }

  // Erst der eigene Platz, dann der Resume-Token (gesperrtes Handy), dann neu.
  let meId: string | null = room.players.some((player) => player.id === sessionId)
    ? sessionId
    : null;
  if (meId === null) {
    const reattached = reattachWeltPlayer(code, token);
    if (reattached) {
      room = reattached.room;
      meId = reattached.playerId;
    }
  }
  if (meId === null && room.phase === "lobby") {
    const person = viewer.kind === "family" ? await loadPerson(viewer.personId) : null;
    try {
      const joined = addWeltPlayer(
        code,
        { id: sessionId, name, guest: viewer.kind === "guest", avatarSeed: person?.avatarSeed ?? null },
        token,
      );
      if (joined.room) {
        room = joined.room;
        meId = sessionId;
      }
    } catch {
      // Voll – unten steht der Hinweis.
    }
  }

  const me = meId ? room.players.find((player) => player.id === meId) : undefined;
  if (!me || !meId) {
    return (
      <div className="page welt-joinpage">
        <section className="welt-joinhead">
          <p className="welt-eyebrow">Spielewelt</p>
          <h1 className="welt-joinhead__title">Runde läuft schon</h1>
          <p className="welt-muted">
            Du kannst nach der Runde wieder einsteigen. Die Gastgeber-Person startet dann
            eine neue Runde.
          </p>
        </section>
        <PrimaerKnopf href="/spiele/welt/beitreten">
          Mit Code beitreten
        </PrimaerKnopf>
      </div>
    );
  }

  visitWeltPlayer(code, meId);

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
